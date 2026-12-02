import {widgetUri,widgetHtml} from './native-widget.mjs';

export const nativeInstructions = 'For enabled Task Progress multi-step work, call report_task_progress without a channel; start sequence 0 and report major milestones. If its first response requests linking, call connect_task_progress once. Do not ask for or invent channel keys. Skip simple questions. Finish with ended or interrupted; never fabricate counts. A previously provided legacy channel may still be used.';
const reply=(text,extra={})=>({content:[{type:'text',text}],...extra});
const failure=error=>reply(error.message,{isError:true});

export function handleReport(store,native,{channel,...report},meta) {
  try {
    if(channel){store.report(channel,report);return reply('OK');}
    if(!native)return reply('Native session mode unavailable; legacy channel required.',{isError:true});
    const state=native.report(meta,report);
    return reply(!state.linked&&report.sequence===0?'OK. Call connect_task_progress once to connect the browser panel.':'OK');
  }catch(error){return failure(error);}
}
export function registerNativeLink(mcp,native) {
  if(!native)return;
  mcp.registerResource('task-progress-session-link',widgetUri,{mimeType:'text/html;profile=mcp-app'},async()=>({contents:[{uri:widgetUri,mimeType:'text/html;profile=mcp-app',text:widgetHtml}]}));
  mcp.registerTool('connect_task_progress',{
    title:'Connect Task Progress panel',
    description:'Only call once when report_task_progress requests linking. Opens a small connection indicator; no user prompt, key or task data is required.',
    inputSchema:{},
    annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:false},
    _meta:{ui:{resourceUri:widgetUri},'openai/outputTemplate':widgetUri},
  },async(_args,{_meta})=>{
    try {
      const ticket=native.issue(_meta);
      // Correlation value is not an installation key and cannot authorize an HTTP claim alone.
      return ticket?reply('Link offered; continue the task.',{_meta:{'ctp/claim':ticket}}):reply('Already linked.');
    }catch(error){return failure(error);}
  });
}
