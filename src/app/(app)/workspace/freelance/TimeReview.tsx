"use client";
import { useEffect, useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase-browser";
import { saveEngagement } from "./actions";

type Row = {id:string; worked_on:string; work_id:string|null; title:string|null; client:string|null; notes:string; minutes:number; billable:boolean; state:string};

function localDate(date = new Date()) {
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
}

function duration(minutes:number) {
  return Math.floor(minutes/60)+"h "+minutes%60+"m";
}

export function Elapsed({start}:{start:string}) {
  const [seconds,setSeconds] = useState(0);
  useEffect(()=>{
    const tick = ()=>setSeconds(Math.max(0,Math.floor((Date.now()-Date.parse(start))/1000)));
    tick();
    const interval = setInterval(tick,1000);
    return ()=>clearInterval(interval);
  },[start]);
  return <strong role="timer" className="text-2xl tabular-nums">{[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":")}</strong>;
}

export function TimerAction({work,row}:{work:string;row?:Row}) {
  const [key,setKey]=useState("");
  useEffect(()=>setKey(crypto.randomUUID()),[]);
  return <form action={saveEngagement} onSubmit={event=>{event.currentTarget.querySelector<HTMLInputElement>('[name=date]')!.value=localDate()}}>
    <input type="hidden" name="date"/>
    <input type="hidden" name="request_key" value={key}/>
    <input type="hidden" name="tool" value="time"/>
    <input type="hidden" name="work_id" value={work}/>
    <input type="hidden" name="action" value="timer"/>
    <input type="hidden" name="timer_action" value={row?"start":"stop"}/>
    <input type="hidden" name="notes" value={row?.notes??""}/>
    {row?.billable && <input type="hidden" name="billable" value="on"/>}
    <button disabled={!key} className="rounded-md bg-blue-700 px-3 py-2 text-sm text-white">{row?"Continue":"Stop and log"}</button>
  </form>;
}

export function TimeReview({running}:{running:boolean}) {
  const [offset,setOffset]=useState(0);
  const [rows,setRows]=useState<Row[]>([]);
  const [heading,setHeading]=useState("");
  const [query,setQuery]=useState("");
  const [state,setState]=useState("");
  useEffect(()=>{
    let active=true;
    const day=new Date();
    day.setDate(day.getDate()-(day.getDay()+6)%7+offset*7);
    const start=localDate(day);
    const label=()=>day.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});
    const first=label();
    day.setDate(day.getDate()+6);
    setHeading(first+" – "+label());
    setState("Loading time…");
    createSupabaseBrowser().rpc("platform_week_time",{p_start:start}).then(({data,error})=>{
      if (!active) return;
      setRows(error?[]:data??[]);
      setState(error?"Couldn’t load this week. Reload to retry.":"");
    });
    return ()=>{active=false};
  },[offset]);
  const shown=rows.filter(r=>[r.title,r.client,r.notes,r.state].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const total=shown.reduce((n,r)=>n+r.minutes,0);
  const billable=shown.reduce((n,r)=>n+(r.billable?r.minutes:0),0);
  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">{heading}</h2>
      <div className="flex gap-3 text-blue-600">
        <button aria-label="Previous week" onClick={()=>setOffset(offset-1)}>←</button>
        <button onClick={()=>setOffset(0)}>This week</button>
        <button aria-label="Next week" onClick={()=>setOffset(offset+1)}>→</button>
      </div>
    </div>
    <input type="search" aria-label="Search time entries" placeholder="Search work, clients or notes" className="w-full rounded-lg border border-current/20 bg-transparent p-2" value={query} onChange={e=>setQuery(e.target.value)}/>
    {state ? <p role="status">{state}</p> : !shown.length ? <p>{query?"No matching entries.":"No time logged this week."}</p> : <>
      <p className="text-sm">{duration(total)} total · {duration(billable)} billable · {duration(total-billable)} nonbillable</p>
      {shown.map(r=><div key={r.id} className="flex flex-wrap items-center gap-3 border-t border-current/15 pt-3">
        <div className="min-w-0 flex-1 break-words">
          <a className="font-medium underline" href={r.work_id?"/workspace/freelance/"+r.work_id+"?tool=time&entry="+r.id+"#entry-"+r.id:"#entry-"+r.id}>{r.title||"Unassigned"}</a>
          <p className="text-sm">{[r.client,r.notes].filter(Boolean).join(" · ")}</p>
          <p className="text-sm">{r.worked_on} · {r.state}</p>
        </div>
        <strong>{duration(r.minutes)}</strong>
        {!running&&r.work_id&&<TimerAction work={r.work_id} row={r}/>}
      </div>)}
    </>}
  </section>;
}
