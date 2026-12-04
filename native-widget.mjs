export const widgetUri='ui://task-progress/session-link.html';
// Prefer MCP Apps notifications. ChatGPT also documents a preloaded result
// envelope; inspect only this component's result metadata, never chat history.
// The final same-origin top-frame offer remains an experimental bridge.
export const widgetHtml=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;padding:8px;font:13px system-ui;color:inherit;background:transparent;color-scheme:light dark}</style></head><body><span id="status" role="status">myGPT Task Progress Bar link v2: script not started</span><script>
(() => {
  const label=document.getElementById('status');
  let ticket=null, retry=null, wait=null, ticks=0, attempts=0, finished=false, initialized=false;
  let receivedResult=false;
  function show(text){label.textContent='myGPT Task Progress Bar link v2: '+text;}
  function notify(method,params){window.parent.postMessage({jsonrpc:'2.0',method,params},'*');}
  function stop(text){
    finished=true;clearInterval(retry);clearInterval(wait);retry=wait=ticket=null;show(text);
  }
  function offer(){
    if(finished||!ticket)return;
    if(attempts++>=40){stop('browser acknowledgement timed out');return;}
    try {window.top.postMessage({type:'ctp-native-claim-v1',ticket},'https://chatgpt.com');}
    catch {stop('browser bridge unavailable');}
  }
  function accept(result,source){
    if(finished||!result||typeof result!=='object')return false;
    receivedResult=true;
    const value=result._meta?.['ctp/claim'];
    if(typeof value!=='string'||!(/^[0-9a-f]{64}$/).test(value))return false;
    if(ticket)return ticket===value; // Duplicate delivery must not restart the clock.
    ticket=value;clearInterval(wait);wait=null;
    show('result received ('+source+'); waiting for browser');
    offer();if(!finished)retry=setInterval(offer,1500);
    return true;
  }
  function readMetadata(metadata){
    if(!metadata||typeof metadata!=='object')return false;
    // Explicit documented result envelopes only, not arbitrary object traversal.
    return accept(metadata.mcp_tool_result,'metadata')||
      accept(metadata.call_tool_result?.mcp_tool_result,'metadata')||
      accept(metadata.call_tool_result,'metadata')||accept(metadata,'metadata');
  }
  function readHost(){
    try {return readMetadata(window.openai?.toolResponseMetadata);}
    catch {return false;}
  }
  window.addEventListener('message',event=>{
    const msg=event.data;
    if(event.source===window.top&&event.origin==='https://chatgpt.com'&&msg?.type==='ctp-native-ack-v1'&&ticket&&!finished){stop('connected');return;}
    if(finished||event.source!==window.parent||msg?.jsonrpc!=='2.0')return;
    if(msg.id===1&&msg.result&&!initialized){
      initialized=true;notify('ui/notifications/initialized',{});
      if(!ticket)show('host initialized; waiting for tool result');
      readHost();return;
    }
    if(msg.method==='ui/notifications/tool-result')accept(msg.params,'MCP');
  });
  window.addEventListener('openai:set_globals',event=>{
    if(!finished&&!ticket)readMetadata(event.detail?.globals?.toolResponseMetadata)||readHost();
  });
  window.addEventListener('pagehide',()=>{
    finished=true;clearInterval(retry);clearInterval(wait);retry=wait=ticket=null;
  });
  show('waiting for host and tool result');
  // Register listeners before initialization and check for preloaded metadata.
  window.parent.postMessage({jsonrpc:'2.0',id:1,method:'ui/initialize',params:{appInfo:{name:'task-progress-link',version:'0.2.0'},appCapabilities:{},protocolVersion:'2026-01-26'}},'*');
  if(!readHost()&&!ticket&&!finished)wait=setInterval(()=>{
    if(readHost()||ticket||finished)return;
    if(++ticks>=30)stop(receivedResult?'tool result missing link metadata':'no tool result received; timed out');
  },500);
})();
</script></body></html>`;
