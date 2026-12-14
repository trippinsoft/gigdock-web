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
  return <figure className="marketing-workspace">
    <div className="workspace-window" aria-hidden="true">
      <div className="window-header">
        <span><img src="/vision-site/shield.svg" alt="" width="19" height="21" /> My GigDock</span>
        <span className="window-avatar" aria-label="Jordan">J</span>
      </div>
      <div className="window-body">
        <div className="window-rail">
          <span className="selected"><Symbol name="home" size={15} />Today</span>
          <span><Symbol name="work" size={15} />Work</span>
          <span><Symbol name="calendar" size={15} />Calendar</span>
          <span><Symbol name="chart" size={15} />Earnings</span>
        </div>
        <div className="window-content">
          <div className="window-greeting"><div><small>Monday, December 14</small><strong>Good morning, Jordan.</strong></div></div>
          <div className="window-widgets">
            <div className="workspace-widget next-widget">
              <div className="widget-label"><Symbol name="calendar" size={15} /> Next up</div>
              <strong>Production crew booking</strong><span>Wed, Dec 16 · 8:00 AM</span>
            </div>
            <div className="workspace-widget money-widget">
              <div className="widget-label"><Symbol name="chart" size={15} /> Earned this month</div>
              <strong>$2,450</strong><span>$800 outstanding</span>
            </div>
            <div className="workspace-widget project-widget">
              <div className="widget-label"><Symbol name="work" size={15} /> Recent work</div>
              <div><span>Freelance design project</span><small>In progress</small></div>
              <div><span>Television production</span><small>Worked</small></div><div><span>Contract editing gig</span><small>Worked</small></div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <figcaption></figcaption>
  </figure>;
}

function PersonalizationPreview() {
  return <figure className="personalization-preview">
    <div className="personalization-canvas" aria-hidden="true">
      <div className="personalization-top"><span><img src="/vision-site/shield.svg" width="17" height="19" alt="" /> My workspace</span></div>
      <div className="personalization-widget"><span className="marketing-icon tint-blue"><Symbol name="calendar" /></span><div><strong>Work Calendar</strong><small>Upcoming bookings and deadlines</small></div></div>
      <div className="personalization-widget"><span className="marketing-icon tint-violet"><Symbol name="chart" /></span><div><strong>Financial Insights</strong><small>Earnings across all your work</small></div></div>
      <div className="personalization-slot"><Symbol name="add" size={17} /> Add another tool</div>
    </div>
  </figure>;
}

function AiPreview() {
  return <figure className="marketing-conversation">
    <div className="marketing-conversation-title"><span className="marketing-icon tint-blue"><Symbol name="ai" /></span><strong>GigDock AI</strong><small>Example</small></div>
    <blockquote>How much did I earn this month, and who still owes me?</blockquote>
    <p>You earned <strong>$2,450</strong> across your gigs and freelance projects. Two payments are still outstanding.</p>
    <dl><div><dt>Brand design project</dt><dd>$600</dd></div><div><dt>Commercial shoot</dt><dd>$200</dd></div><div className="conversation-total"><dt>Total outstanding</dt><dd>$800</dd></div></dl>
    <figcaption>Example using fictional work records.</figcaption>
  </figure>;
}

function TextAction({ children, onClick }) {
  return <button type="button" className="marketing-action" onClick={onClick}>{children}<Symbol name="arrow" size={17} /></button>;
}

function Waitlist() {
 const [email,setEmail]=useState(""); const [status,setStatus]=useState("");
 async function join(e){e.preventDefault();if(status==="sending")return;setStatus("sending");try{const r=await fetch("https://thewnhnbbjendvgezmmx.supabase.co/rest/v1/gigdock_waitlist",{method:"POST",headers:{apikey:"sb_publishable_f2-uILNB2ChUHKHqYX1qCQ_qSFJhW6r","Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({email:email.trim().toLowerCase()})});if(!r.ok&&r.status!==409)throw Error();setStatus("done");}catch{setStatus("error");}}
 return <section id="early-access" className="marketing-shell marketing-section" style={{textAlign:"center",scrollMarginTop:100}}><h2>Make your work easier with GigDock.</h2><p>Be among the first to experience GigDock. Join the waitlist for early access.</p>{status==="done"?<p role="status">You're on the waitlist! We'll be in touch when early access is available.</p>:<form onSubmit={join} style={{display:"flex",gap:12,flexWrap:"wrap",justifyContent:"center",marginTop:20}}><input type="email" aria-label="Email address" placeholder="Email address" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} style={{padding:12,border:"1px solid #b9c9df",borderRadius:8,minWidth:0,width:280}}/><button className="marketing-action" style={{background:"#2563eb",color:"white",padding:"12px 20px",borderRadius:8}} disabled={status==="sending"}>{status==="sending"?"Joining…":"Join the Waitlist"}</button>{status==="error"&&<p role="alert">Unable to join right now. Please try again.</p>}</form>}</section>;
}
export default function WorkspaceMarketing({ go, open }) {
  return <main className="workspace-marketing">
    <section className="marketing-hero">
      <div className="marketing-shell marketing-hero-grid">
        <div className="marketing-hero-copy">
          
          <h1>You do the work. <span style={{color:"#2563eb"}}>GigDock helps you manage the rest.</span></h1><h2 style={{fontSize:"1.2rem",lineHeight:1.4,marginTop:16}}>The customizable workspace for entertainment and freelance professionals.</h2>
          <p className="marketing-lead">Choose the tools you need to find work, manage gigs and clients, track earnings, create invoices and stay organized.</p>
          <div style={{display:"flex",gap:16,flexWrap:"wrap",alignItems:"center"}}><button type="button" className="marketing-action" style={{background:"#2563eb",color:"white",padding:"12px 20px",borderRadius:8}} onClick={()=>document.getElementById("early-access").scrollIntoView({behavior:"smooth"})}>Get Early Access</button><TextAction onClick={() => go("marketplace")}>Explore tools</TextAction></div>
        </div>
        <WorkspacePreview />
      </div>
    </section>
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
<section className="marketing-shell marketing-section"><div className="marketing-heading" style={{textAlign:"center",margin:"0 auto 24px"}}><h2>Simplify the way you manage your work.</h2><p>Less juggling between apps, spreadsheets and services.</p></div><div style={{maxWidth:760,margin:"auto",border:"1px solid #dbe5f2",borderRadius:16,overflow:"hidden"}}>{[["Instead of...","With GigDock"],["Spreadsheets to track gigs","GigTrack","work"],["Separate scheduling apps","Work Calendar","calendar"],["Standalone invoicing software","Simple Invoicing","file"],["Separate client management tools","Client Manager","work"],["Independent time trackers","Time Tracker","clock"],["Manually calculating earnings","Financial Insights","chart"]].map(([a,b,i])=><div key={b} style={{display:"grid",gridTemplateColumns:"1fr 1fr",borderBottom:"1px solid #dbe5f2",fontSize:"clamp(13px,2vw,16px)"}}><div style={{padding:14,background:"#f8fafc",color:"#475569",display:"flex",alignItems:"center",gap:8}}>{i&&<Symbol name={i} size={16}/>}<span>{a}</span></div><div style={{padding:14,background:"#eff6ff",color:"#1d4ed8",display:"flex",alignItems:"center",gap:8}}>{i&&<Symbol name={i} size={16}/>}<strong>{b}</strong></div></div>)}</div><div style={{textAlign:"center",marginTop:24}}><strong>One workspace. Shared data. Your choice of tools.</strong><p>Choose the tools you need, keep your information connected and add more as your needs grow.</p></div></section>    <section className="marketing-personalization" aria-labelledby="personalize-heading">
      <div className="marketing-shell marketing-section marketing-split">
        <div className="marketing-heading">
          <p className="marketing-kicker">Make it yours</p>
          <h2 id="personalize-heading">A workspace that changes with your work.</h2>
          <p>Personalize your workspace by adding the tools you need as your professional needs change. In the future, you'll also be able to create your own custom tools.</p>
        </div>
        <PersonalizationPreview />
      </div>
    </section>
    <section className="marketing-shell marketing-section marketing-split" aria-labelledby="marketing-ai-heading">
      <div className="marketing-heading">
        <p className="marketing-kicker">GigDock AI</p>
        <h2 id="marketing-ai-heading">Need an answer? Just ask.</h2>
        <p>Ask questions about your gigs, earnings, payments and more in everyday language.</p>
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
