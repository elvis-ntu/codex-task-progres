// No model channel, prompt text or install key is returned to the content script.
export async function nativeSnapshot(pair,message,provisional,request=fetch) {
  const result={paired:true,mode:pair.mode,binding:'native:'+pair.channel,native:true,snapshot:null};
  if(provisional)return message.type==='snapshot'?result:{ok:false};
  if(!['snapshot','native-claim'].includes(message.type))return {ok:false};
  const claim=message.type==='native-claim', mode=pair.mode==='detailed'?'detailed':'balanced';
  if(claim&&(typeof message.ticket!=='string'||!(/^[0-9a-f]{64}$/).test(message.ticket)))return {ok:false};
  const headers={Authorization:'Bearer '+pair.channel,'X-Task-Progress-Install-Key':pair.installKey};
  const url=pair.origin+(claim?'/native-claim':'/native-progress-state');
  const options={credentials:'omit',redirect:'error',cache:'no-store'};
  try {
    // Older relays accept a ticket-only Balanced claim. Detailed requires the
    // new protocol and must never silently fall back to the legacy channel.
    const body=claim?{ticket:message.ticket,...(mode==='detailed'?{mode}:{})}:{mode};
    let response=await request(url,{...options,method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(2500)});
    if(!claim&&response.status===405&&mode==='balanced')
      response=await request(url,{...options,method:'GET',headers,signal:AbortSignal.timeout(2500)});
    if(!response.ok)return claim?{ok:false,http:response.status}:{...result,error:true,relayHttp:response.status,
      ...(response.status===405&&mode==='detailed'?{relayError:'detailed-relay-upgrade-required'}:{})};
    const view=await response.json();
    if(claim)return {ok:view?.ok===true,http:response.status};
    if(view!==null&&(typeof view?.turnId!=='string'||!Array.isArray(view.tasks)||view.tasks.length>50||
      !['running','ended','interrupted'].includes(view.status)||!Number.isFinite(view.elapsed)))throw new Error('Invalid snapshot');
    return {...result,relayHttp:response.status,snapshot:view};
  }catch{return claim?{ok:false}:{...result,error:true,relayError:'unreachable-or-invalid'};}
}
