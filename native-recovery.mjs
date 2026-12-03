import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, renameSync, rmSync, statSync, openSync, closeSync, fsyncSync } from 'node:fs';
import { dirname, win32 } from 'node:path';

const hex = value => typeof value==='string' && /^[0-9a-f]{64}$/.test(value);
const maxBytes=128*1024, maxRows=128;
const aad=Buffer.from('ctp:native-bindings:v1');

// Managed Windows installations already keep DPAPI credentials in LocalAppData.
// Manual non-Windows installations can opt in with a dedicated local state file.
export function nativeRecoveryPath({platform=process.platform,env=process.env}={}) {
  if(env.CTP_NATIVE_STATE_PATH)return env.CTP_NATIVE_STATE_PATH;
  return platform==='win32'&&env.LOCALAPPDATA?win32.join(env.LOCALAPPDATA,'CodexTaskProgressLive','native-bindings.v1'):undefined;
}
function valid(rows) {
  if(!Array.isArray(rows)||rows.length>maxRows)return false;
  const keys=new Set(), bindings=new Set();
  for(const row of rows) {
    if(!row||Object.keys(row).length!==4||!hex(row.key)||!hex(row.owner)||!hex(row.binding)||
      !Number.isSafeInteger(row.touched)||row.touched<0||keys.has(row.key)||bindings.has(row.binding))return false;
    keys.add(row.key);bindings.add(row.binding);
  }
  return true;
}

// The existing DPAPI-protected installation key supplies independent keys for
// session identity and authenticated encryption. No raw identity, reader token,
// ticket, prompt, task title or task count is persisted.
export function createNativeRecovery(path,installKey) {
  if(typeof path!=='string'||!path||!hex(installKey))throw new Error('Invalid native recovery configuration');
  const derive=label=>createHmac('sha256',Buffer.from(installKey,'hex')).update(label).digest();
  const identityKey=derive('ctp:native-identity:v1'), encryptionKey=derive('ctp:native-recovery-encryption:v1');
  let status='empty';
  function load() {
    try {
      if(statSync(path).size>maxBytes)throw new Error('size');
      const payload=readFileSync(path);
      if(payload.length<29||payload.length>maxBytes)throw new Error('size');
      const decipher=createDecipheriv('aes-256-gcm',encryptionKey,payload.subarray(0,12));
      decipher.setAAD(aad);decipher.setAuthTag(payload.subarray(12,28));
      const rows=JSON.parse(Buffer.concat([decipher.update(payload.subarray(28)),decipher.final()]).toString('utf8'));
      if(!valid(rows))throw new Error('invalid records');
      status='ready';return rows;
    } catch(error) {status=error?.code==='ENOENT'?'empty':'read-error';return [];}
  }
  function save(rows) {
    if(!valid(rows)){status='write-error';return false;}
    let temp,fd;
    try {
      mkdirSync(dirname(path),{recursive:true,mode:0o700});
      const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',encryptionKey,iv);
      cipher.setAAD(aad);
      const encrypted=Buffer.concat([cipher.update(JSON.stringify(rows),'utf8'),cipher.final()]);
      const payload=Buffer.concat([iv,cipher.getAuthTag(),encrypted]);
      temp=path+'.'+randomBytes(12).toString('hex')+'.tmp';
      fd=openSync(temp,'wx',0o600);writeFileSync(fd,payload);fsyncSync(fd);closeSync(fd);fd=undefined;
      renameSync(temp,path);status='ready';return true;
    } catch {status='write-error';return false;}
    finally {
      if(fd!==undefined)try{closeSync(fd);}catch{}
      if(temp)try{rmSync(temp,{force:true});}catch{}
    }
  }
  return {identityKey,load,save,get status(){return status;}};
}
