import { useState } from "react";
const iconPaths = {
  home: "M3 10l9-7 9 7v10H3z M9 20v-7h6v7",
  work: "M3 7h18v13H3z M8 7V4h8v3 M3 12h18",
  calendar: "M4 5h16v16H4z M7 3v4 M17 3v4 M4 10h16 M8 14h2 M14 14h2",
  chart: "M4 4v16h16 M8 16v-3 M13 16V9 M18 16V5",
  file: "M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7",
  search: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6",
  ai: "M12 2l2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7z",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2",
  add: "M12 5v14M5 12h14",
  check: "m5 12 4 4L19 6",
  drag: "M9 5h.1m5.9 0h.1M9 12h.1m5.9 0h.1M9 19h.1m5.9 0h.1",
};

export function Symbol({ name, size = 19 }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>;
}

const featuredTools = [
["gigs","GigTrack","work","Manage bookings, hours, compensation and payments.","mint","Stay on top of every gig"],
["finance","Financial Insights","chart","Understand your earnings and outstanding payments.","violet","Know what you've earned and what you're owed"],
["invoice","Simple Invoicing","file","Create invoices and track payments.","peach","Spend less time billing clients"],
["calendar","Work Calendar","calendar","See bookings, deadlines and commitments together.","blue","Keep your work on schedule"],
["clients","Client Manager","work","Organize client details and project history.","mint","Keep every client and project organized"],
["extra","ExtraJobs","search","Discover entertainment casting opportunities.","blue","Find your next opportunity"],
];

function WorkspacePreview() {
  const earnings = [1300, 1950, 1620, 2080, 1850, 2450];
  const points = earnings.map((amount, i) => [6 + i * 56, 80 - amount / 34]);
  const line = points.map(([x,y],i) => i
    ? `C${x-31} ${points[i-1][1]} ${x-25} ${y} ${x} ${y}`
    : `M${x} ${y}`).join(" ");
  const ask = <div className="gd-ask"><Symbol name="ai"/>Ask GigDock AI<Symbol name="arrow"/></div>;
  return <figure className="gd-scene">
    <div className="gd-desktop" aria-hidden="true">
      <div className="gd-bar"><img src="/vision-site/shield.svg" alt=""/>My GigDock
        <span>Today</span><span>Work</span><span>Calendar</span><span>Earnings</span><b>J</b>
      </div>
      <div className="gd-greeting">Good morning, Jordan.{ask}</div>
      <div className="gd-panels">
        <div className="gd-panel">
          <div className="gd-totals"><div>Earned this month<b>$2,450</b></div><div>Outstanding<b>$800</b></div></div>
          <svg viewBox="0 0 292 81" className="gd-chart">
            <defs><linearGradient id="gd-fill" x2="0" y2="1"><stop stopColor="#297aff" stopOpacity=".32"/><stop offset="1" stopColor="#297aff" stopOpacity=".02"/></linearGradient></defs>
            <path d="M0 20H292 M0 48H292 M0 76H292" stroke="#d8e1f2" strokeDasharray="3 3"/>
            <path d={line+" V80 H6 Z"} fill="url(#gd-fill)"/>
            <path d={line} stroke="#2563eb" strokeWidth="2.6" fill="none"/>
            {points.map(([x,y])=><circle key={x} cx={x} cy={y} r="3.6" fill="#2563eb" stroke="white" strokeWidth="1.5"/>)}
          </svg>
          <div className="gd-months">{["Jul","Aug","Sep","Oct","Nov","Dec"].map(m=><span key={m}>{m}</span>)}</div>
        </div>
        <div className="gd-panel"><strong>Active projects</strong>
          <div className="gd-line"><Symbol name="work"/>Northline · Brand design<i style={{"--done":"75%"}}/></div>
          <div className="gd-line"><Symbol name="file"/>Bluejay · Film edit<i style={{"--done":"45%"}}/></div>
        </div>
        <div className="gd-panel"><strong>Recent payments</strong>
          <div className="gd-line"><Symbol name="check"/>Harbor Studios<em>Received</em><b>+$950</b></div>
          <div className="gd-line"><Symbol name="check"/>Juniper Design<em>Received</em><b>+$700</b></div>
        </div>
      </div>
    </div>
    <div className="gd-phone" aria-hidden="true">
      <div className="gd-brand"><img src="/vision-site/shield.svg" alt=""/>My GigDock</div>
      <b>Today</b>Monday, Dec 14
      <div className="gd-event">Design review<span>10:00 AM · Northline</span></div>
      <strong>Up next</strong>
      <div className="gd-event gd-crew">Crew booking<span>Dec 16 · 8:00 AM</span></div>
      <div className="gd-owed">Outstanding<b>$800</b></div>
      {ask}
    </div>
    <figcaption className="preview-description">Illustrative web and mobile views of Jordan’s workspace. A design review and crew booking share one schedule. December earnings total $2,450 with $800 outstanding.</figcaption>
  </figure>;
}

const workspaceExamples = [
  ["Entertainment", [["search", "Casting opportunities"], ["calendar", "Upcoming bookings"], ["work", "Gig compensation"], ["chart", "Outstanding payments"]]],
  ["Freelance", [["work", "Active client projects"], ["calendar", "Upcoming deadlines"], ["clock", "Billable hours"], ["file", "Outstanding invoices"]]],
];

function PersonalizationPreview() {
  return <div className="workspace-examples">
    {workspaceExamples.map(([title, items]) => (
      <section key={title}>
        <h3>{title}</h3>
        <ul>{items.map(([icon, label]) => (
          <li key={label}><Symbol name={icon} size={16} />{label}</li>
        ))}</ul>
      </section>
    ))}
  </div>;
}

const connectedSteps = [
  ["calendar", "Book a gig", "The date appears on your work calendar."],
  ["clock", "Log your hours", "Your earnings reflect the time you worked and your agreed rate."],
  ["file", "Prepare an invoice", "Choose unbilled hours from the project without typing them in again."],
  ["chart", "Record a payment", "Your outstanding balance and financial insights update together."],
];

function ConnectedWork() {
  return <section className="marketing-shell marketing-section connected-work">
    <div className="marketing-heading">
      <h2>How many apps does one job take?</h2>
      <ul className="tool-comparison">
        {[
          ["work", "violet", "Booking details", "your inbox"],
          ["clock", "peach", "Hours", "a spreadsheet"],
          ["file", "mint", "Invoices", "a separate app"],
        ].map(([icon, tint, task, location]) => (
          <li key={task}>
            <span className={`marketing-icon tint-${tint}`}><Symbol name={icon} /></span>
            <span>{task} in <strong>{location}</strong></span>
          </li>
        ))}
      </ul>
      <p>Instead of copying details from one app to another, manage your gigs and projects, track time and invoice clients in one GigDock workspace.</p>
    </div>
    <div className="work-flow">
      <p className="marketing-kicker">With GigDock</p>
      <h3>Record your work once.</h3>
      <ol>{connectedSteps.map(([icon, title, copy]) => (
        <li key={title}><span className="marketing-icon tint-blue"><Symbol name={icon} /></span>
          <div><strong>{title}</strong><p>{copy}</p></div>
        </li>
      ))}</ol>
    </div>
  </section>;
}

function AiPreview() {
  return <figure className="marketing-conversation">
    <div className="marketing-conversation-title"><span className="marketing-icon tint-blue"><Symbol name="ai" /></span><strong>GigDock AI</strong><small>Example</small></div>
    <blockquote>How much did I earn this month, and who still owes me?</blockquote>
    <p>You earned <strong>$2,450</strong> across your gigs and freelance projects. Two payments are still outstanding.</p>
    <dl><div><dt>Freelance design project</dt><dd>$600</dd></div><div><dt>Television production</dt><dd>$200</dd></div><div className="conversation-total"><dt>Total outstanding</dt><dd>$800</dd></div></dl>
    <blockquote>I received the $600 for the design project yesterday. Can you record it?</blockquote>
    <p>I’ve prepared the payment for your review. Once you confirm, the remaining balance will be <strong>$200</strong> for the television production.</p>
    <figcaption>Example using fictional work records.</figcaption>
  </figure>;
}

function TextAction({ children, onClick }) {
  return <button type="button" className="marketing-action" onClick={onClick}>{children}<Symbol name="arrow" size={17} /></button>;
}

function Waitlist() {
 const [email,setEmail]=useState(""); const [status,setStatus]=useState("");
 async function join(e){e.preventDefault();if(status==="sending")return;setStatus("sending");try{const r=await fetch("https://thewnhnbbjendvgezmmx.supabase.co/rest/v1/gigdock_waitlist",{method:"POST",headers:{apikey:"sb_publishable_f2-uILNB2ChUHKHqYX1qCQ_qSFJhW6r","Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({email:email.trim().toLowerCase()})});if (!r.ok) {
      if (r.status !== 409 || (await r.json()).code !== "23505") throw Error();
    }setStatus("done");}catch{setStatus("error");}}
 return <section id="early-access" className="marketing-shell marketing-section" style={{textAlign:"center",scrollMarginTop:100}}><h2>Make your work easier with GigDock.</h2><p>Join the GigDock early-access waitlist. We’ll email you when access is available.</p>{status==="done"?<p role="status">You're on the waitlist! We'll be in touch when early access is available.</p>:<form onSubmit={join} style={{display:"flex",gap:12,flexWrap:"wrap",justifyContent:"center",marginTop:20}}><input type="email" aria-label="Email address" placeholder="Email address" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} style={{padding:12,border:"1px solid #b9c9df",borderRadius:8,minWidth:0,width:280}}/><button className="marketing-action" style={{background:"#2563eb",color:"white",padding:"12px 20px",borderRadius:8}} disabled={status==="sending"}>{status==="sending"?"Joining…":"Join the Waitlist"}</button>{status==="error"&&<p role="alert">Unable to join right now. Please try again.</p>}</form>}</section>;
}
export default function WorkspaceMarketing({ go, open }) {
  return <main className="workspace-marketing">
    <section className="marketing-hero">
      <div className="marketing-shell marketing-hero-grid">
        <div className="marketing-hero-copy">
          
          <h1>You do the work. <span style={{color:"#2563eb"}}>GigDock helps you <br className="hero-mobile-break"/>manage the rest.</span></h1><h2 style={{fontSize:"1.2rem",lineHeight:1.4,marginTop:16}}>The customizable workspace for entertainment and freelance professionals.</h2>
          <p className="marketing-lead">Choose the tools you need to find work, manage gigs and clients, track earnings, create invoices and stay organized.</p>
          <div style={{display:"flex",gap:16,flexWrap:"wrap",alignItems:"center"}}><button type="button" className="marketing-action" style={{background:"#2563eb",color:"white",padding:"12px 20px",borderRadius:8}} onClick={()=>document.getElementById("early-access").scrollIntoView({behavior:"smooth"})}>Get Early Access</button><TextAction onClick={() => go("marketplace")}>Explore tools</TextAction></div>
        </div>
        <WorkspacePreview />
      </div>
    </section>
    <ConnectedWork />
    <section className="marketing-shell marketing-section" aria-labelledby="featured-heading">
      <div className="marketing-heading">
        <p className="marketing-kicker">Featured tools</p>
        <h2 id="featured-heading">Manage your work. Get paid.</h2>
        <p>Start with the tools you need for the work you do. Explore some of the specialized tools available for your workspace.</p>
      </div>
      <div className="marketing-tool-list">
        {featuredTools.map(([id, name, icon, description, color, benefit]) => <button type="button" className="marketing-tool" key={id} onClick={() => open(id)}>
          <span className={"marketing-icon tint-" + color}><Symbol name={icon} /></span>
          <span><strong>{benefit}</strong><small style={{fontWeight:600}}>{name}</small><small>{description}</small></span>
          <span className="marketing-tool-arrow"><Symbol name="arrow" size={18} /></span>
        </button>)}
      </div>
      <TextAction onClick={() => go("marketplace")}>Explore all tools</TextAction>
    </section>
    <section className="marketing-personalization" aria-labelledby="personalize-heading">
      <div className="marketing-shell marketing-section marketing-split">
        <div className="marketing-heading">
          <p className="marketing-kicker">Make it yours</p>
          <h2 id="personalize-heading">Your workspace. Your way.</h2>
          <p>Choose the tools you need, regardless of the type of work you do. Manage multiple occupations in one workspace and add or create tools as your needs change.</p>
        </div>
        <PersonalizationPreview />
      </div>
    </section>
    <section className="marketing-shell marketing-section marketing-split" aria-labelledby="marketing-ai-heading">
      <div className="marketing-heading">
        <p className="marketing-kicker">GigDock AI</p>
        <h2 id="marketing-ai-heading">Need an answer? Just ask.<br />Need something done? Just say so.</h2>
        <p>With your gigs, projects and payments connected, GigDock AI can answer a question and help you prepare the next step for review.</p>
        <TextAction onClick={() => go("ai")}>Explore more AI examples</TextAction>
      </div>
      <AiPreview />
    </section>
    <section className="marketing-trust">
      <div className="marketing-shell">
        <img src="/vision-site/shield.svg" alt="" width="32" height="35" />
        <div><h2>Your work. Your data.</h2><p>Choose which tools can access your records and keep control as your needs change.</p></div>
        <TextAction onClick={() => go("trust")}>Trust & Security</TextAction>
      </div>
    </section>
    <Waitlist />
  </main>;
}
