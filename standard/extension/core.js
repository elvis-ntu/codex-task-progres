/* Standard edition: deterministic, transport-free turn state machine.
 * A displayed percentage describes only a verified visible task list, never hidden AI work. */
(function (root) {
  'use strict';
  const STATES = new Set(['pending','running','completed','failed']);
  const IDLE_GRACE = 3000, START_TIMEOUT = 15000, QUIET_TIMEOUT = 30000;
  function validatePlan(plan) {
    if (!Array.isArray(plan) || !plan.length || plan.length > 40) return null;
    const ids = new Set(), rows = [];
    for (const row of plan) {
      if (!row || typeof row.id !== 'string' || !row.id || ids.has(row.id) ||
          typeof row.title !== 'string' || !row.title.trim() || !STATES.has(row.status)) return null;
      ids.add(row.id); rows.push({ id:row.id, title:row.title.trim().slice(0,160), status:row.status });
    }
    return rows;
  }
  function createTracker() {
    let route = null, user = null, assistant = null, turn = null, now = 0, initialized = false;
    const advance = at => { if (Number.isFinite(at)) now = Math.max(now, at); };
    const begin = (source, state='starting') => ({source,state,start:now,end:null,quiet:null,hadActivity:false,stop:false,plan:null,stale:false,phase:null,assistant:null});
    const active = o => o.busy || o.waiting;
    function snapshot() {
      const rows = turn?.plan || [];
      const done = rows.filter(r=>r.status==='completed').length;
      return {state:turn?.state || 'idle',source:turn?.source || null,
        elapsed:turn ? Math.floor(Math.max(0,(turn.end ?? now)-turn.start)/1000) : 0,
        rows:rows.map(r=>({...r})),done,total:rows.length,
        percent:rows.length ? Math.round(done*100/rows.length) : null,
        stale:!!turn?.stale,phase:turn?.phase || null};
    }
    function observe(o) {
      advance(o.at);
      if (!o.route) { route=user=assistant=turn=null; initialized=false; return snapshot(); }
      // Keep a newly sent draft only when its concrete route carries the same user identity.
      const migrate = initialized && route?.startsWith('draft:') && o.route.startsWith('chat:') &&
        !!user && user===o.user && !!turn && ['starting','working','waiting','quiet'].includes(turn.state);
      if (!initialized || (route!==o.route && !migrate)) {
        route=o.route; user=o.user || null; assistant=o.assistant || null; turn=null; initialized=true;
        if (active(o)) turn=begin('observed');
      } else {
        route=o.route;
        if (o.user && o.user!==user) {
          // A trusted send may precede the new rendered message; preserve its start time.
          if (turn?.source==='send' && !turn.userConfirmed && now-turn.start<=START_TIMEOUT) {
            turn.userConfirmed=true;
            turn.plan=null; turn.phase=null; turn.assistant=null; turn.stale=false;
          } else turn=begin('message');
          user=o.user; assistant=null;
        }
        // A new generation (regenerate/edit) may reuse the user message.
        if (active(o) && (!turn || (turn.end!==null && o.assistant && assistant && o.assistant!==assistant))) turn=begin('observed');
        if (o.assistant && assistant && o.assistant!==assistant && turn) {
          // A regenerated/replaced answer must not inherit another answer's rows.
          turn.plan=null; turn.phase=null; turn.stale=false;
          if (turn.end!==null && active(o)) turn=begin('observed');
        }
        if (o.assistant) assistant=o.assistant;
      }
      if (!turn) return snapshot();
      // Never attach a previous answer's rows while a new send is awaiting its user message.
      const awaiting = turn.source==='send' && !turn.userConfirmed;
      const plan=awaiting?null:validatePlan(o.plan);
      const changedPlan=!!(plan&&turn.plan&&JSON.stringify(plan)!==JSON.stringify(turn.plan)&&
        (turn.end===null||turn.state==='unconfirmed')&&!o.terminal&&!o.error&&!turn.stop);
      // New verified visible rows are activity evidence, even during a gap in the Stop control.
      // They never by themselves prove the entire task finished.
      // A newly observed busy edge can precede the DOM's user-message insertion.
      if (active(o)||changedPlan) {
        turn.state=o.waiting?'waiting':'working'; turn.hadActivity=true; turn.end=null; turn.quiet=null;
      } else if (turn.end===null) {
        if (turn.quiet===null) turn.quiet=now;
        const quietFor=now-turn.quiet;
        if (quietFor>=IDLE_GRACE && turn.stop && turn.hadActivity) {
          turn.state='stopped'; turn.end=now;
        } else if (!awaiting && quietFor>=IDLE_GRACE && o.error) {
          turn.state='error'; turn.end=now;
        } else if (!awaiting && quietFor>=IDLE_GRACE && o.terminal && (turn.hadActivity || turn.source==='message' || turn.userConfirmed)) {
          turn.state='finished'; turn.end=now;
        } else if (!turn.hadActivity && now-turn.start>=START_TIMEOUT) {
          turn.state='unconfirmed'; turn.end=now;
        } else if (turn.hadActivity && quietFor>=QUIET_TIMEOUT) {
          turn.state='unconfirmed'; turn.end=now;
        } else if (turn.hadActivity && quietFor>=IDLE_GRACE) turn.state='quiet';
      }
      if (!awaiting) {
        if (plan) { turn.plan=plan; turn.stale=false; }
        else if (turn.plan) turn.stale=true;
        turn.phase=o.phase || null;
      }
      return snapshot();
    }
    return {observe, snapshot,
      noteSend(o) {
        observe(o); if (!o.route || active(o)) return snapshot();
        // One physical submit can emit click and submit; coalesce them.
        if (!(turn?.source==='send' && !turn.userConfirmed && now-turn.start<1000)) turn=begin('send');
        return snapshot();
      },
      noteStop(o) { observe(o); if (turn && active(o)) turn.stop=true; return snapshot(); },
      reset() {route=user=assistant=turn=null; initialized=false; return snapshot();}
    };
  }
  const api={createTracker,validatePlan};
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.MyGPTStandardCore=api;
})(globalThis);
