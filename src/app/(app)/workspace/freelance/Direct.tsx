"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { saveEngagement } from "./actions";

type Entry={id:string; worked_on:string; minutes:number; billable:boolean; notes:string};
type Time={timer:null|{started_at:string; work_id:string|null; notes:string}; entries:Entry[]};
const field="block w-full min-w-0 rounded-md border border-current/25 bg-transparent p-2";
const button="rounded-md bg-blue-700 px-4 py-2 text-white";
const card="grid min-w-0 gap-3 rounded-xl border border-current/20 p-4";
function localDay(){
 const d=new Date();
 return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function Fields({tool}:{tool:string}){
 const [key,setKey]=useState("");
 useEffect(()=>setKey(crypto.randomUUID()),[]);
 return <><input type="hidden" name="tool" value={tool}/><input type="hidden" name="request_key" value={key}/></>;
}
function DateInput(){
 const [day,setDay]=useState("");
 useEffect(()=>setDay(localDay()),[]);
 return <label>Date<input type="date" className={field} name="date" required value={day} onChange={e=>setDay(e.target.value)}/></label>;
}
export function PersonalTime({data,projects}:{data:Time;projects:{id:string;title:string}[]}){
 const timer=data.timer;
 function form(row?:Entry,start=false){
  return <form className={card} action={saveEngagement}>
   <Fields tool="time"/>
   {row?<><input type="hidden" name="entry" value={row.id}/><label>Date<input className={field} type="date" name="date" defaultValue={row.worked_on} required/></label></>:<DateInput/>}
   {!start&&<label>Minutes<input className={field} name="minutes" type="number" min="1" max="1440" required defaultValue={row?.minutes}/></label>}
   <label>Description<input className={field} name="notes" maxLength={2000} defaultValue={row?.notes}/></label>
   <label><input type="checkbox" name="billable" defaultChecked={row?.billable}/> Billable</label>
   <button name="action" value={start?"personal_start":"personal_save"} className={button}>{start?"Start timer":row?"Save changes":"Log time"}</button>
  </form>;
 }
 return <section className="space-y-4">
  <div className="grid gap-4 sm:grid-cols-2">
   {!timer?form(undefined,true):timer.work_id?<Link className="underline" href={"/workspace/freelance/"+timer.work_id+"?tool=time"}>Open running project timer</Link>:
   <form action={saveEngagement} className={card}>
    <Fields tool="time"/><input type="hidden" name="started" value={timer.started_at}/>
    <p>Running since {new Date(timer.started_at).toISOString().slice(0,16).replace("T"," ")} UTC · {timer.notes}</p>
    <p>For sessions over 24 hours, discard and log each day manually.</p>
    <button className={button} name="action" value="personal_stop">Stop and log</button>
    <button name="action" value="personal_cancel">Discard timer</button>
   </form>}
   {form()}
  </div>
  <h2 className="text-xl font-semibold">Unassigned time · {data.entries.reduce((n,t)=>n+t.minutes,0)} minutes</h2>
  <p>Billable time starts contributing to hourly earnings when you assign it to an hourly project.</p>
  {data.entries.map(t=><details className="border-b py-2" key={t.id}>
   <summary className="cursor-pointer break-words">{t.worked_on} · {t.minutes} min · {t.billable?"Billable":"Nonbillable"} · {t.notes}</summary>
   {form(t)}
   {!!projects.length&&<form action={saveEngagement} className={card}><Fields tool="time"/>
    <input type="hidden" name="entry" value={t.id}/>
    <label>Assign saved entry to<select name="project" className={field} required defaultValue=""><option disabled value="">Choose a project</option>
    {projects.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}</select></label>
    <button className={button} name="action" value="personal_assign">Confirm assignment</button>
   </form>}
  </details>)}
 </section>;
}
export function DirectInvoice({clients,roles,initial}:{clients:{id:string;name:string}[];roles:{role_key:string;label:string}[];initial?:string}){
 const [client,setClient]=useState(initial??"");
 const [lines,setLines]=useState([0]);
 return <form className={card} action={saveEngagement}>
  <Fields tool="invoices"/>
  <h2 className="text-xl font-semibold">New invoice</h2>
  <label>From<input name="issuer" required maxLength={200} className={field}/></label>
  <label>Bill to<select name="client_id" className={field} value={client} onChange={e=>setClient(e.target.value)}><option value="">New customer</option>
   {clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
  {!client&&<div className="grid gap-3 sm:grid-cols-2">
   <label>Customer name<input className={field} name="client_name" required maxLength={200}/></label>
   <label>Customer email<input className={field} name="client_email" type="email" maxLength={254}/></label>
  </div>}
  <div className="grid gap-3 sm:grid-cols-2"><DateInput/><label>Due date<input className={field} name="due_date" type="date" required/></label></div>
  <label>Work role<select className={field} name="role"><option value="">Unclassified</option>{roles.map(r=><option key={r.role_key} value={r.role_key}>{r.label}</option>)}</select></label>
  {lines.map((id,i)=><div className="grid gap-2 sm:grid-cols-[1fr_9rem_auto] items-end" key={id}>
   <label>Item {i+1}<input className={field} name="item" required maxLength={200}/></label>
   <label>Amount (USD)<input className={field} name="amount" type="number" min="0.01" step="0.01" required/></label>
   {lines.length>1&&<button type="button" onClick={()=>setLines(lines.filter(n=>n!==id))}>Remove</button>}
  </div>)}
  <button type="button" className="justify-self-start underline" disabled={lines.length>=100} onClick={()=>setLines([...lines,Math.max(...lines)+1])}>Add line item</button>
  <p>Creates a linked work record for this invoice. For existing work, choose a project below. Drafts are not sent and do not count as earnings.</p>
  <button className={button} name="action" value="direct_invoice">Create draft</button>
 </form>;
}
