export const widgetUri='ui://task-progress/session-link.html';
// Standard MCP Apps host handshake; the final browser-extension message is an
// experimental bridge, not an official ChatGPT extension API. Never include
// task data, session IDs or the browser's durable reader capability.
export const widgetHtml=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;padding:8px;font:13px system-ui;color:inherit;background:transparent;color-scheme:light dark}</style></head><body><span id="status" role="status">Connecting Task Progress...</span><script>
let ticket=null,timer=null,attempts=0;
const status=document.getElementById('status');
function notify(method,params){window.parent.postMessage({jsonrpc:'2.0',method,params},'*');}
function stop(){clearInterval(timer);timer=null;ticket=null;}
function offer(){if(!ticket||attempts++>=80){stop();status.textContent='Progress connection not confirmed';return;}window.top.postMessage({type:'ctp-native-claim-v1',ticket},'https://chatgpt.com');}
window.addEventListener('message',event=>{
  const msg=event.data;
  if(event.source===window.top&&event.origin==='https://chatgpt.com'&&msg?.type==='ctp-native-ack-v1'&&ticket){stop();status.textContent='Task Progress connected';return;}
  if(event.source!==window.parent||msg?.jsonrpc!=='2.0')return;
  if(msg.id===1&&msg.result){notify('ui/notifications/initialized',{});return;}
  if(msg.method==='ui/notifications/tool-result'){
    const value=msg.params?._meta?.['ctp/claim'];
    if(typeof value!=='string'||!(/^[0-9a-f]{64}$/).test(value))return;
    stop();ticket=value;attempts=0;offer();timer=setInterval(offer,1500);
  }
});
window.parent.postMessage({jsonrpc:'2.0',id:1,method:'ui/initialize',params:{appInfo:{name:'task-progress-link',version:'0.1.0'},appCapabilities:{},protocolVersion:'2026-01-26'}},'*');
</script></body></html>`;
