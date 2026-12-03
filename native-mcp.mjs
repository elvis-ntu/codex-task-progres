import {widgetUri,widgetHtml} from './native-widget.mjs';

export const nativeInstructions = 'When Task Progress is enabled and report_task_progress is available, report every multi-step user turn, including follow-ups, debugging, research and code changes. Start a fresh turnId at sequence 0, status running, with the full initial task list BEFORE substantive work or other work tools whenever possible; do not wait for the first completed milestone. Do not reuse the previous turnId or require a separate setup message. Call report_task_progress without a channel unless using an explicit legacy channel. Include count:{done,total} for each task with a known measurable total (files, test cases, or other real work units); update the count when work is verified, not as time passes. Omit unknown totals. Plain OK means Balanced (major milestones); a Detailed response requests updates when task status or verified subitem counts change, coalescing simultaneous changes. Follow the latest report response; never invent counts or add tools solely for progress. When a report requests linking, call connect_task_progress once for that request; later reports may request linking again if no live offer exists. Do not ask for or invent channel keys. If a report returns RECOVERY_REQUIRED, resend the same turnId with sequence 0, running, patch false and the full truthful task list, then continue with sequence 1 (including a terminal report if finished). Skip simple questions. Finish with ended or interrupted; never fabricate counts. A previously provided legacy channel may still be used.';
const reply=(text,extra={})=>({content:[{type:'text',text}],...extra});
const failure=error=>reply(error.message,{isError:true});

export function handleReport(store,native,{channel,...report},meta) {
  try {
    if(channel){store.report(channel,report);return reply('OK');}
    if(!native)return reply('Native session mode unavailable; legacy channel required.',{isError:true});
    const state=native.report(meta,report);
    if(!state.linked&&(report.sequence===0||native.needsLink(meta)))return reply('OK. Call connect_task_progress once to connect the browser panel.');
    if(state.mode==='detailed'&&report.status==='running')return reply('OK. Detailed: include count:{done,total} for each task with a known measurable total; patch at each meaningful verified subitem or status change, coalescing simultaneous changes. If a count is not possible, use genuinely meaningful task rows. Never invent counts.');
    return reply('OK');
  }catch(error){
    if(error?.code==='MISSING_BASELINE')return reply('RECOVERY_REQUIRED: Relay has no baseline. Resend the full report for the same turnId with sequence 0, status running, patch false and all currently known tasks and verified counts. Then continue with sequence 1; if finished, send ended/interrupted at sequence 1. Do not invent or recover unknown counts.',{isError:true});
    return failure(error);
  }
}
export function registerNativeLink(mcp,native) {
  if(!native)return;
  mcp.registerResource('task-progress-session-link',widgetUri,{mimeType:'text/html;profile=mcp-app'},async()=>({contents:[{uri:widgetUri,mimeType:'text/html;profile=mcp-app',text:widgetHtml}]}));
  mcp.registerTool('connect_task_progress',{
    title:'Connect Task Progress panel',
    description:'Call once for a report_task_progress response that requests linking. Opens a small connection indicator; no user prompt, key or task data is required.',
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
