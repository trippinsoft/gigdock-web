"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { aiExamples, solutionDetails } from "./vision-content";

const navigation = [
  ["home", "Home"], ["marketplace", "Marketplace"], ["ai", "GigDock AI"], ["creators", "Creators & Developers"], ["trust", "Trust & Security"],
];

const paths = {
  arrow: "M6 18L18 6 M8 6h10v10",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  close: "M6 6l12 12 M6 18L18 6",
  work: "M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M10 12v2h4v-2",
  calendar: "M4 5h16v16H4z M7 3v4 M17 3v4 M4 10h16 M8 14h2 M14 14h2 M8 17h2",
  chart: "M4 4v16h16 M8 16v-3 M13 16V9 M18 16V5",
  ai: "M12 2l2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7z",
  money: "M3 6h18v14H3z M3 10h18 M7 15h4",
  files: "M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 7v6l4 2",
  people: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M4 21v-2a8 6 0 0 1 16 0v2",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3",
  check: "M4 12l5 5L20 6",
  code: "M7 7l-5 5 5 5 M17 7l5 5-5 5 M14 4l-4 16",
  link: "M8 16l8-8 M6 10l-2 2a4 4 0 0 0 6 6l2-2 M12 8l2-2a4 4 0 0 1 6 6l-2 2",
  search: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6",
  route: "M4 18a2 2 0 1 0 4 0 2 2 0 0 0-4 0 M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h8 M16 3l3 3-3 3",
};

const products = [
  ["extra", "ExtraJobs", "search", "Entertainment", "Find background casting opportunities and keep track of applications."],
  ["gigs", "GigTrack", "work", "Both", "Manage bookings, work dates, hours, compensation and payments."],
  ["finance", "Financial Insights", "chart", "Both", "See what you earned and received across different kinds of work."],
  ["watchdog", "Payment Monitor", "money", "Both", "See who owes you, track partial payments and follow up on balances."],
  ["calendar", "Work Calendar", "calendar", "Both", "See bookings and work dates in one schedule."],
  ["invoice", "Invoicing", "files", "Freelance", "Draft and issue invoices for hours, deposits and milestones."],
  ["freelance", "Project Manager", "work", "Freelance", "Keep client engagements, scope and project work together."],
  ["clients", "Client Manager", "people", "Freelance", "Organize contacts, billing information and client history."],
  ["time", "Time Tracker", "clock", "Freelance", "Capture billable and nonbillable time with manual entry or a timer."],
  ["expenses", "Expense Tracker", "money", "Both", "Record and categorize business expenses and associate them with work."],
  ["mileage", "Mileage Tracker", "route", "Both", "Log work trips and review mileage over time."],
  ["documents", "Document Manager", "files", "Both", "Organize agreements, vouchers, pay stubs and receipts."],
  ["pay", "Pay Checker", "check", "Entertainment", "Explore specialized entertainment compensation checks for complex pay agreements."],
  ["tax-reports", "Tax Ready / Advanced Reports", "chart", "Both", "Organize earnings, payments, expenses and mileage for tax preparation."],
  ["estimates-agreements", "Estimates & Agreements", "files", "Freelance", "Prepare client estimates and agreements that can carry into projects and invoicing."],
  ["lens", "LensFlow", "work", "Freelance", "Illustrative independent solution for photography clients and shoots.", "Concept"],
  ["report", "Earnings by Client", "chart", "Both", "Illustrative report for comparing earnings by client or production company.", "Concept"],
  ["music", "Performance Manager", "calendar", "Entertainment", "Illustrative tool for venue bookings, performance dates and payments.", "Concept"],
];

const trust = [
  ["lock", "Private by default", "Your work and financial records are private to your account."],
  ["link", "Scoped permissions", "Connected solutions request access to the specific operations and records they need."],
  ["people", "Share the solution", "Each person uses a shared solution with their own account and records."],
  ["check", "Revocable access", "Manage connected solutions and revoke their grants."],
  ["files", "Data portability", "Keeping access to your own work history and exports is a platform design commitment."],
  ["ai", "Review important changes", "Review proposed changes before the Assistant records a payment, logs work or saves an invoice draft."],
];

function Icon({ name, size = 22 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
function Brand() {
  return <a className="brand" href="#home" aria-label="GigDock home"><img src="/vision-site/shield.svg" width="32" height="34" alt="" />GigDock</a>;
}
function Primary({ href, children, variant = "" }) {
  return <a className={"button " + variant} href={href}>{children}<Icon name="arrow" size={14} /></a>;
}
function Header({ view, menu, setMenu }) {
  return <header className="header"><nav className="shell nav" aria-label="Main navigation">
    <Brand />
    <button className="menu-toggle" type="button" aria-expanded={menu} aria-controls="site-nav" onClick={() => setMenu(!menu)}>{menu ? "Close" : "Menu"} <Icon name={menu ? "close" : "menu"} size={15} /></button>
    <div className={"navlinks " + (menu ? "open" : "")} id="site-nav">
      {navigation.map(([key,label]) => <a key={key} href={"#" + key} onClick={() => setMenu(false)} aria-current={view === key ? "page" : undefined}>{label}</a>)}

    </div>

  </nav></header>;
}
function Footer() {
  return <footer><div className="shell footer-row"><Brand /><div className="footer-links">{navigation.map(([key,label]) => <a key={key} href={"#" + key}>{label}</a>)}</div></div></footer>;
}
function Intro({ label, title, copy, children }) {
  return <div className="intro"><div className="shell"><p className="eyebrow">{label}</p><h1>{title}</h1><p className="lead">{copy}</p>{children}</div></div>;
}
function SectionTitle({ label, title, copy }) {
  return <div className="section-title"><p className="eyebrow">{label}</p><h2>{title}</h2>{copy && <p>{copy}</p>}</div>;
}
function Product({ product }) {
  const [key, name, icon, audience, summary, status] = product;
  return <a href={"#solution/" + key} className="product">
    <span className={"app-icon palette-" + icon}><Icon name={icon} /></span>
    <span className="product-text"><strong>{name}</strong><small>{status ? "Community example" : "Solution example"} · {audience}</small><span>{summary}</span></span>
    <span className="product-arrow">View Solution <Icon name="arrow" size={13} /></span>
  </a>;
}
function Artwork() {
  return <figure className="artwork" aria-label="Interchangeable solutions and GigDock AI connect to the same private work information">
    <div className="art-image" />
    <div className="art-node node-work"><Icon name="work" size={17} /> <span>Solution A</span></div>
    <div className="art-node node-calendar"><Icon name="calendar" size={17} /> <span>Solution B</span></div>
    <div className="art-node node-insights"><Icon name="chart" size={17} /> <span>Solution C</span></div>
    <div className="art-node node-ai"><Icon name="ai" size={17} /> <span>GigDock AI</span></div>
    <figcaption><span className="live-dot" /> One private source of work data</figcaption>
  </figure>;
}
function Conversation({ entry, compact = false }) {
  return <div className={"conversation " + (compact ? "compact" : "")}>
    <div className="conversation-heading"><span className="app-icon palette-ai"><Icon name="ai" size={18} /></span><strong>GigDock AI</strong><small>Illustrative example</small></div>
    <p className="prompt">{entry[1]}</p><p className="answer">{entry[2]}</p>
    <ul className="data-list">{entry[3].split("|").map(row => {
      const [label, amount] = row.split(" · ");
      return <li key={row}><span>{label}</span>{amount && <strong>{amount}</strong>}</li>;
    })}</ul>
    {entry[4] && <><p className="prompt">{entry[4]}</p><p className="answer">{entry[5]}</p></>}
  </div>;
}
const aiHeadline = <><span className="ai-headline-line">Need an answer? Just ask.</span>{" "}<span className="ai-headline-line">Need something done? Just say so.</span></>;

const homeAiExample = [
  ...aiExamples[1],
  "I received the $900 for the website redesign. Record it.",
  "I’ve prepared a $900 payment for that project. Review the payment date and method before saving.",
];

const accessMethods = [
  ["work", "My GigDock", "Your personal workspace for the solutions you use."],
  ["calendar", "Native apps", "Compatible mobile apps designed for different ways of working."],
  ["link", "Websites", "Compatible independent web applications."],
  ["ai", "Compatible AI assistants", "Authorized assistants that can help answer questions and accomplish tasks."],
];

function Home() {
  return <>
    <section className="hero"><div className="shell hero-grid">
      <div className="hero-copy"><p className="eyebrow"><span className="live-dot" /> Built for gig workers & freelancers</p>
        <h1>All the ways you work. <span>One place to manage them.</span></h1>
        <p className="lead">Choose the tools you need to manage your gigs, projects, clients, schedules and finances. Keep everything connected and let AI help you get things done.</p>
        <p><strong>Your work. Your solutions. Your data.</strong></p>
      </div><Artwork />
    </div></section>
    <section className="principles" aria-label="What makes GigDock different"><div className="shell section">
      <SectionTitle label="Simplify your work" title="Less time managing. More time doing what you love." copy="Keeping track of your work shouldn't mean juggling multiple apps, spreadsheets and scattered information." />
      <div className="access-grid">
        <article><span className="app-icon palette-work"><Icon name="work" /></span><div><h3>Work &amp; projects</h3><p>Keep track of gigs, clients and projects.</p></div></article>
        <article><span className="app-icon palette-calendar"><Icon name="calendar" /></span><div><h3>Schedules</h3><p>Know what’s coming up.</p></div></article>
        <article><span className="app-icon palette-money"><Icon name="money" /></span><div><h3>Earnings &amp; payments</h3><p>See what you’ve earned and what you’re owed.</p></div></article>
        <article><span className="app-icon palette-files"><Icon name="files" /></span><div><h3>Expenses &amp; records</h3><p>Keep important information together.</p></div></article>
      </div>
      <p>GigDock brings it all together without forcing you to use tools you don't need.</p>
      <div className="principle-grid">
        <div><Icon name="work" /><div><h2>Choose your solutions.</h2><p>Use the tools you need rather than being forced into a predefined application.</p></div></div>
        <div><Icon name="link" /><div><h2>Keep your information connected.</h2><p>Your information stays with you, even as you add or change solutions.</p></div></div>
        <div><Icon name="ai" /><div><h2>Make AI work for you.</h2><p>Ask questions and accomplish tasks using information from across all the ways you work.</p></div></div>
      </div>
    </div></section>
    <section className="shell section">
      <SectionTitle label="Connected by design" title="Different solutions. All your work, connected." copy="Choose solutions from different developers or create your own. Compatible solutions work with the information you authorize them to access." />
      <p><strong>Enter information once. Use it across your solutions.</strong></p>
      <p>Change the tools you use without having to start over or lose your work history.</p>
      <div className="access-grid">
        <article><span className="app-icon palette-work"><Icon name="work" /></span><div><h3>Entertainment</h3><p>Gigs &amp; engagements</p></div></article>
        <article><span className="app-icon palette-people"><Icon name="people" /></span><div><h3>Freelance</h3><p>Clients &amp; projects</p></div></article>
      </div>
      <div className="notice"><strong>Your connected information</strong><p>Private · Shared across authorized solutions</p></div>
      <div className="access-grid">{[["calendar","Schedule"],["chart","Earnings"],["money","Payments"],["ai","AI"]].map(([icon,title])=><article key={title}><span className={"app-icon palette-"+icon}><Icon name={icon}/></span><h3>{title}</h3></article>)}</div>
    </section>
    <section className="tinted"><div className="shell section" aria-labelledby="once-title">
      <div className="section-title"><p className="eyebrow">A simple example</p><h2 id="once-title">Everything works together.</h2><p>Imagine completing a gig or project.</p></div>
      <ol className="journey-grid">
        <li><span>1</span><div><h3>Record your work</h3><p>Enter what you did and what you earned.</p></div></li>
        <li><span>2</span><div><h3>Keep everything connected</h3><p>Your earnings, schedule and outstanding payments reflect the same work.</p></div></li>
        <li><span>3</span><div><h3>Get the complete picture</h3><p>See how much you've made, what's coming up and who still owes you.</p></div></li>
      </ol>
      <p><strong>One entry. No unnecessary duplication.</strong></p>
    </div></section>
    <section className="market-preview"><div className="shell section">
      <SectionTitle label="The GigDock Marketplace" title="Find the solutions you need. Create the ones you don’t have." copy="Discover specialized tools that fit the way you work. Start with what you need today and add more whenever you want." />
      <p>A few examples of marketplace solutions</p>
      <div className="product-grid">{["extra","gigs","freelance","invoice"].map(key => <Product key={key} product={products.find(item => item[0] === key)} />)}</div>
      <div className="notice"><strong>Not sure where to start?</strong><p>Explore ready-to-use workspace concepts with solutions designed around the kind of work you do.</p></div>
      <div className="market-action"><Primary href="#marketplace" variant="quiet">Explore the Marketplace</Primary></div>
    </div></section>
    <section className="tinted"><div className="shell section">
      <SectionTitle label="GigDock AI" title={aiHeadline} copy="Because your information is connected, AI can help you understand your work and get things done across your solutions." />
      <div className="split"><Conversation entry={["Money & payments","How much have I earned this month, and who still owes me?","You’ve earned $6,850 this month. Of that amount, $1,450 is still outstanding.","Earned · $6,850|Payments applied · $5,400|Outstanding · $1,450"]} compact /><Conversation entry={["Time & invoices","Create an invoice for last week's work.","I've prepared an invoice based on your recorded hours and agreed rate.","Draft invoice · Northline Creative|12 hours × $125 · $1,500|Status · Ready for review"]} compact /></div>
      <p>Use your solutions normally, or simply have a conversation with AI. It’s your choice.</p>
      <Primary href="#ai">Explore what AI can do</Primary>
    </div></section>
    <section className="shell section"><SectionTitle label="Your choice" title="Work wherever and however you prefer." copy="Your information isn't tied to a single application." />
      <div className="access-grid">{accessMethods.map(([icon,title,copy]) => <article key={title}><span className={"app-icon palette-"+icon}><Icon name={icon} /></span><div><h3>{title}</h3><p>{copy}</p></div></article>)}</div>
      <div className="notice"><strong>Your connected GigDock data</strong><p>Access the same authorized information wherever you choose to work.</p></div>
    </section>
    <section className="shell section two-panels">
      <article><span className="app-icon palette-code"><Icon name="code" /></span><h2>Create the tools you wish existed.</h2><p>Whether you have an idea for a simple tool or an entire application, GigDock gives you a foundation to build upon.</p><ul><li>Describe your idea to AI</li><li>Customize a template</li><li>Build or bring your own application</li></ul><p>Keep it for yourself, share it with others or sell it in the Marketplace.</p><a className="text-link" href="#creators">Explore creator possibilities <Icon name="arrow" size={13} /></a></article>
      <article><span className="app-icon palette-lock"><Icon name="lock" /></span><h2>Your work. Your data. Your choice.</h2><p>Your information belongs to you. Choose which solutions can access it and retain control as your needs change.</p><ul><li>Private by default</li><li>Permission-controlled access</li><li>Revoke access whenever you choose</li><li>Take your work records with you</li></ul><a className="text-link" href="#trust">Our trust and security principles <Icon name="arrow" size={13} /></a></article>
    </section>
    <section className="tinted"><div className="shell section"><SectionTitle title="Make GigDock yours." copy="Choose the solutions you need. Keep everything connected. Let AI help you along the way." /><Primary href="#marketplace">Explore the Marketplace</Primary></div></section>
  </>;
}
function Marketplace() {
  const [audience, setAudience] = useState("All");
  const [search, setSearch] = useState("");
  const found = products.filter(p => (audience === "All" || p[3] === "Both" || p[3] === audience) && p.slice(1).join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  return <><Intro label="Marketplace" title="Choose the tools that fit your work." copy="This catalog shows the GigDock product vision. Browse proposed solutions and capabilities. Listings are for exploration, with no installation or purchase through this site." />
    <section className="shell section catalog">
      <div className="filters"><div className="pills" aria-label="Filter by type of work">{["All","Entertainment","Freelance"].map(a => <button key={a} aria-pressed={audience===a} onClick={() => setAudience(a)} type="button">{a}</button>)}</div>
        <label className="search"><Icon name="search" size={18} /><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search solutions" aria-label="Search solutions" /></label></div>
      {found.length ? <div className="product-grid">{found.map(product => <Product key={product[0]} product={product} />)}</div> : <p className="empty" role="status">No matching solutions. Try a different search.</p>}
      <div className="bundles"><SectionTitle label="Workspace concepts" title="Start with a useful set of tools." />
        <div className="two-panels"><article><h3>Background Actor Essentials</h3><p>The proposed workspace brings together ExtraJobs for opportunities, GigTrack for bookings, and tools for compensation and payments.</p></article><article><h3>Freelance Professional Essentials</h3><p>Start with clients, projects, time and invoices in a workspace designed for freelance work.</p></article></div>
      </div>
    </section></>;
}
function Ai() {
  const [category,setCategory] = useState("All");
  const [search,setSearch] = useState("");
  const first = ["All", ...new Set(aiExamples.map(row => row[0]))];
  const found = aiExamples.filter(row => (category === "All" || row[0] === category) && row.join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  return <><Intro label="GigDock AI" title={aiHeadline} copy="Connected work records give GigDock AI more context. These examples show how it could answer questions across gigs and client projects, then prepare changes for your review." />
    <section className="shell section ai-section"><div className="filters"><div className="pills" aria-label="Filter AI examples">{first.map(a => <button type="button" key={a} aria-pressed={category===a} onClick={() => setCategory(a)}>{a}</button>)}</div>
      <label className="search"><Icon name="search" size={18} /><input type="search" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search AI examples" placeholder="Search AI examples" /></label></div>
      {found.length ? <div className="example-list">{found.map((row, i) => <details key={row[1]} open={i===0 ? true : undefined}><summary><Icon name="ai" size={17} /><span>{row[1]}</span><small>{row[0]}</small></summary><Conversation entry={row} /></details>)}</div> : <p className="empty" role="status">No matching examples. Try a different search.</p>}
      <div className="notice"><strong>Assistant and Builder</strong><p>The Assistant vision focuses on managing work. The separate Builder concept focuses on creating solutions.</p></div>
    </section></>;
}
function Creators({ technical }) {
  const points = technical ? [
    ["work","Shared data and operations","Reuse authorized work, schedule, client and financial records."],
    ["lock","Authentication and permissions","Request scoped access with the user’s authorization."],
    ["code","APIs and AI connectivity","Use supported platform operations through the API and MCP."],
    ["link","Independent experiences","Build web, native and embedded experiences using shared contracts."],
    ["files","Versioned solutions","A portable specification and submission pipeline are future capabilities."],
    ["people","Marketplace distribution","Private sharing and marketplace submission have separate lifecycles."],
  ] : [
    ["ai","Create with AI","Describe the solution you need. The proposed AI Builder would help you create and refine it without software development experience."],
    ["files","Start with a template","Choose an existing starting point and customize it to fit how you work."],
    ["code","Build your own application","Use your preferred development tools or connect an existing application through authorized GigDock interfaces."],
  ];
  return <><Intro label="Creators & Developers" title={technical ? "Build on shared GigDock capabilities." : "Build for the work you know."}
    copy={technical ? "Explore the proposed developer platform for building independent experiences on shared data and operations." : "Three ways into one ecosystem. The GigDock vision welcomes anyone with an idea, including people who have never written code."} />
    <section className="shell section"><div className="feature-grid">{points.map(([icon,title,copy]) => <article key={title}><span className={"app-icon palette-"+icon}><Icon name={icon} /></span><h2>{title}</h2><p>{copy}</p></article>)}</div>
      {!technical && <><div className="notice"><strong>Choose who can use your solution</strong><p>In the proposed ecosystem, you could keep a solution private, share it with others, or offer it for free or sell it through the Marketplace.</p></div><RevenueCalculator /></>}
      <div className="notice"><strong>{technical ? "Design with user authorization" : "Explore the developer platform"}</strong>
      <p>{technical ? "The design supports experiences with and without AI. Publishing and commercial tools are envisioned capabilities." : "Learn how permissions, shared operations and independent experiences fit together."}</p>
      {!technical && <div className="actions"><Primary href="#platform">Explore developer platform</Primary></div>}</div>
    </section></>;
}
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const illustrativeMarketplaceCommission = 15;

function RevenueCalculator() {
  const [purchases, setPurchases] = useState(200);
  const [price, setPrice] = useState(15);
  const gross = purchases * price;
  return <section className="revenue" aria-labelledby="revenue-title">
    <h2 id="revenue-title">Creator revenue calculator</h2>
    <p>Estimate proceeds from one-time purchases with an illustrative {illustrativeMarketplaceCommission}% GigDock Marketplace commission.</p>
    <div className="revenue-grid">
      <div className="revenue-controls">
        <label><span>Purchases</span><output>{purchases}</output><input type="range" aria-label="Purchases" min="0" max="2000" step="25" value={purchases} onChange={e => setPurchases(Number(e.target.value))} /></label>
        <label><span>One-time price</span><output>{currency.format(price)}</output><input type="range" aria-label="One-time price" min="1" max="100" value={price} onChange={e => setPrice(Number(e.target.value))} /></label>
      </div>
      <dl className="revenue-results" aria-live="polite">
        <div><dt>Gross sales</dt><dd>{currency.format(gross)}</dd></div>
        <div><dt>Estimated creator proceeds</dt><dd>{currency.format(gross * (100 - illustrativeMarketplaceCommission) / 100)}</dd></div>
      </dl>
    </div>
    <p className="revenue-note">Illustrative estimates exclude taxes, payment processing, refunds and other costs. Independent applications distributed outside the Marketplace may set their own pricing models.</p>
  </section>;
}
function Trust() {
  return <><Intro label="Trust & Security" title="Your work. Your data. Your choice." copy="Privacy, user control and portability are design commitments for the proposed connected experience." />
    <section className="shell section"><div className="feature-grid">{trust.map(([icon,title,copy]) => <article key={title}><span className={"app-icon palette-"+icon}><Icon name={icon} /></span><h2>{title}</h2><p>{copy}</p></article>)}</div>
    </section></>;
}
function Detail({ id }) {
  const item = products.find(p => p[0] === id);
  if (!item) return <Intro label="Marketplace" title="Solution unavailable." copy="Explore the concept catalog."><Primary href="#marketplace">Browse Marketplace</Primary></Intro>;
  const [, name, icon, , copy, status] = item;
  const [audience, capabilities, connected] = solutionDetails[id];
  return <><Intro label={status ? "Community concept" : "Solution concept"} title={name} copy={copy}>
    <div className="actions"><Primary href="#marketplace" variant="outline">Back to Marketplace</Primary></div></Intro>
    <section className="shell section solution-detail">
      <div className="detail-section"><span className={"app-icon palette-"+icon}><Icon name={icon} size={26} /></span><div><h2>Who it’s for</h2><p>{audience}.</p></div></div>
      <div className="feature-grid solution-features">
        <article><span className="app-icon palette-work"><Icon name="check" /></span><h2>Proposed capabilities</h2><ul>{capabilities.map(capability => <li key={capability}>{capability}</li>)}</ul></article>
        <article><span className="app-icon palette-link"><Icon name="link" /></span><h2>What connected data makes possible</h2><p>{connected}</p></article>
      </div>
      <p className="trust-note">{id === "extra" ? "ExtraJobs exists as a standalone opportunity service. This page describes its proposed experience within GigDock." : id === "pay" ? "Pay Checker is a future solution concept. Its release timing is undecided." : "This listing describes a proposed GigDock solution. The capabilities above are part of the product vision."}</p>
    </section></>;
}
function parseHash() {
  const hash = window.location.hash.slice(1);
  if (hash.startsWith("solution/")) return { view:"detail", id:hash.split("/")[1] };
  return { view:["marketplace","ai","creators","platform","trust","my"].includes(hash) ? hash : "home" };
}
export default function Page() {
  const [route,setRoute] = useState({ view:"home" });
  const [menu,setMenu] = useState(false);
  const content = useRef(null);
  useEffect(() => {
    const previousRestoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    function onHash() {
      setRoute(parseHash());
      setMenu(false);
    }
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => {
      history.scrollRestoration = previousRestoration;
      window.removeEventListener("hashchange", onHash);
    };
  },[]);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    if (window.location.hash) content.current?.focus({ preventScroll: true });
  }, [route.view, route.id]);
  const views = { home:<Home />, marketplace:<Marketplace />, ai:<Ai />, creators:<Creators />, platform:<Creators technical />, trust:<Trust />,
    detail:<Detail id={route.id} />, my:<Intro label="Workspace concept" title="My GigDock" copy="The proposed My GigDock workspace would bring your selected solutions together in one place."><Primary href="#marketplace">Browse solution concepts</Primary></Intro> };
  return <><a href="#main-content" className="skip" onClick={event => { event.preventDefault(); content.current?.focus(); }}>Skip to content</a><Header view={route.view} menu={menu} setMenu={setMenu} />
    <div className="vision-disclaimer" style={{textAlign:"center",padding:"8px 16px",fontSize:"12px",background:"#e8effb",color:"#253c60"}}>GigDock Vision preview · Proposed capabilities and illustrative examples, not a live marketplace.</div><main id="main-content" tabIndex={-1} ref={content} key={route.view + (route.id ?? "")}>{views[route.view]}</main><Footer /></>;
}
