"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { aiExamples } from "./vision-content";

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
  ["gigs", "Gig Tracker", "work", "Both", "Manage bookings, work dates, hours, compensation and payments."],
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
  ["pay", "Pay Checker", "check", "Entertainment", "Understand earned compensation and compare it with recorded payments."],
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
  return <footer><div className="shell footer-row"><Brand /><div className="footer-links">{navigation.map(([key,label]) => <a key={key} href={"#" + key}>{label}</a>)}<a href="/workspace">Workspace <Icon name="arrow" size={13} /></a></div></div></footer>;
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
    <span className="product-arrow"><Icon name="arrow" size={15} /></span>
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
const homeAiExample = [
  ...aiExamples[1],
  "I received the $900 for the website redesign. Record it.",
  "I’ve prepared a $900 payment for that project. Review the payment date and method before saving.",
];

const accessMethods = [
  ["work", "My GigDock", "Open the solutions you use from your personal workspace."],
  ["calendar", "Native apps", "Use compatible mobile apps built for the way you work."],
  ["link", "Websites", "Open a compatible solution directly in your browser."],
  ["ai", "Compatible AI assistants", "Connect an assistant you authorize to ask questions or help with tasks."],
];

function Home() {
  return <>
    <section className="hero"><div className="shell hero-grid">
      <div className="hero-copy"><p className="eyebrow"><span className="live-dot" /> Built for gig workers & freelancers</p>
        <h1>All the ways you work. <span>One place to manage them.</span></h1>
        <p className="lead">Choose the tools you need to manage gigs, projects, clients, schedules and finances. Keep everything connected, with AI to help you get things done.</p>
      </div><Artwork />
    </div></section>
    <section className="principles" aria-label="Why connected work matters"><div className="shell principle-grid">
      <div><Icon name="files" /><div><h2>Work gets scattered.</h2><p>A booking in your inbox, a date in your calendar and a payment in a spreadsheet. Keeping them in sync takes time.</p></div></div>
      <div><Icon name="link" /><div><h2>Keep one connected record.</h2><p>Your gigs, client projects, dates and payments stay together as you add or switch solutions.</p></div></div>
    </div></section>
    <section className="shell section" aria-labelledby="once-title">
      <div className="section-title"><p className="eyebrow">One record, many uses</p><h2 id="once-title">Enter a booking once.</h2><p>Add a shoot with its date and agreed pay. Other solutions you authorize can use that same information.</p></div>
      <ol className="journey-grid">
        <li><span>1</span><div><h3>Add the booking</h3><p>Record the shoot date and agreed pay.</p></div></li>
        <li><span>2</span><div><h3>See it on your schedule</h3><p>The date appears alongside your other work.</p></div></li>
        <li><span>3</span><div><h3>Track what you’re owed</h3><p>After the shoot, see what you earned and which payments are still due.</p></div></li>
      </ol>
    </section>
    <section className="market-preview"><div className="shell section"><div className="section-heading-row"><SectionTitle label="Marketplace" title="Choose the solutions that fit your work." copy="The Marketplace brings together focused tools from GigDock and independent creators. Start with what you need and add or switch tools as your work changes." /></div>
      <div className="product-grid">{["extra","gigs","time","invoice","finance","watchdog"].map(key => <Product key={key} product={products.find(item => item[0] === key)} />)}</div>
      <div className="market-action"><Primary href="#marketplace" variant="quiet">Browse Marketplace</Primary></div>
    </div></section>
    <section className="tinted"><div className="shell section split"><div><SectionTitle label="GigDock AI" title="Ask about your work. Then act on it." copy="AI can use the authorized records you’ve already entered. Ask who owes you across gigs and client projects, then ask it to draft a payment entry for your review." /><Primary href="#ai">Explore AI examples</Primary></div><Conversation entry={homeAiExample} compact /></div></section>
    <section className="shell section"><SectionTitle label="Access" title="Use GigDock wherever you work." copy="Choose how you access your solutions. Your authorized information stays connected across them." />
      <div className="access-grid">
        {accessMethods.map(([icon, title, copy]) => <article key={title}><span className={"app-icon palette-" + icon}><Icon name={icon} /></span><div><h3>{title}</h3><p>{copy}</p></div></article>)}
      </div>
    </section>
    <section className="shell section two-panels">
      <article><span className="app-icon palette-code"><Icon name="code" /></span><h2>Build for the work you know.</h2><p>Explore the opportunity to create specialized solutions for your own workflow or for other professionals.</p><a className="text-link" href="#creators">Creators & Developers <Icon name="arrow" size={13} /></a></article>
      <article><span className="app-icon palette-lock"><Icon name="lock" /></span><h2>Your work stays yours.</h2><p>Manage what connected solutions can access, and revoke access when you need to.</p><a className="text-link" href="#trust">Trust & Security <Icon name="arrow" size={13} /></a></article>
    </section>
  </>;
}
function Marketplace() {
  const [audience, setAudience] = useState("All");
  const [search, setSearch] = useState("");
  const found = products.filter(p => (audience === "All" || p[3] === "Both" || p[3] === audience) && p.slice(1).join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  return <><Intro label="Marketplace" title="Choose the tools that fit your work." copy="Explore examples of solutions for entertainment, freelance work and everything you do across both." />
    <section className="shell section catalog">
      <div className="filters"><div className="pills" aria-label="Filter by type of work">{["All","Entertainment","Freelance"].map(a => <button key={a} aria-pressed={audience===a} onClick={() => setAudience(a)} type="button">{a}</button>)}</div>
        <label className="search"><Icon name="search" size={18} /><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search solutions" aria-label="Search solutions" /></label></div>
      {found.length ? <div className="product-grid">{found.map(product => <Product key={product[0]} product={product} />)}</div> : <p className="empty" role="status">No matching solutions. Try a different search.</p>}
      <div className="bundles"><SectionTitle label="Curated workspaces" title="Start with a useful set of tools." />
        <div className="two-panels"><article><h3>Background Actor Essentials</h3><p>Find opportunities, track bookings and checks, and follow payments from one workspace.</p></article><article><h3>Freelance Professional Essentials</h3><p>Start with clients, projects, time and invoices in a workspace designed for freelance work.</p></article></div>
      </div>
    </section></>;
}
function Ai() {
  const [category,setCategory] = useState("All");
  const [search,setSearch] = useState("");
  const first = ["All", ...new Set(aiExamples.map(row => row[0]))];
  const found = aiExamples.filter(row => (category === "All" || row[0] === category) && row.join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  return <><Intro label="GigDock AI" title="Ask about your work. Get things done." copy="Explore example questions, financial answers and reviewed drafts from across your work." />
    <section className="shell section ai-section"><div className="filters"><div className="pills" aria-label="Filter AI examples">{first.map(a => <button type="button" key={a} aria-pressed={category===a} onClick={() => setCategory(a)}>{a}</button>)}</div>
      <label className="search"><Icon name="search" size={18} /><input type="search" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search AI examples" placeholder="Search AI examples" /></label></div>
      {found.length ? <div className="example-list">{found.map((row, i) => <details key={row[1]} open={i===0 ? true : undefined}><summary><Icon name="ai" size={17} /><span>{row[1]}</span><small>{row[0]}</small></summary><Conversation entry={row} /></details>)}</div> : <p className="empty" role="status">No matching examples. Try a different search.</p>}
      <div className="notice"><strong>Assistant and Builder</strong><p>Assistant helps you understand and manage your work. Builder is a separate solution-creation experience.</p><a className="text-link" href="/workspace/assistant">Open Assistant <Icon name="arrow" size={13} /></a></div>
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
    ["work","Start from a real workflow","Create a tool that solves a problem you know, from tracking work to organizing client payments."],
    ["code","Build with your own tools","Use authorized platform interfaces to develop independent websites, tools or apps."],
    ["people","Share or publish","Keep solutions private, share with others, or explore future marketplace distribution."],
  ];
  return <><Intro label="Creators & Developers" title={technical ? "Build on shared GigDock capabilities." : "Build for the work you know."}
    copy={technical ? "Use shared data and operations for an independent product experience." : "Create specialized tools for your profession and explore the opportunity to share them with other independent workers."} />
    <section className="shell section"><div className="feature-grid">{points.map(([icon,title,copy]) => <article key={title}><span className={"app-icon palette-"+icon}><Icon name={icon} /></span><h2>{title}</h2><p>{copy}</p></article>)}</div>
      {!technical && <RevenueCalculator />}
      <div className="notice"><strong>{technical ? "Design with user authorization" : "Explore the developer platform"}</strong>
      <p>{technical ? "Customers can use compatible solutions without AI. Publishing and commercial tools are future capabilities." : "Learn how permissions, shared operations and independent experiences fit together."}</p>
      <div className="actions">{!technical && <Primary href="#platform">Developer platform</Primary>}<Primary href="/workspace/builder" variant="quiet">Open Builder</Primary></div></div>
    </section></>;
}
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function RevenueCalculator() {
  const [purchases, setPurchases] = useState(200);
  const [price, setPrice] = useState(15);
  const [fee, setFee] = useState(15);
  const gross = purchases * price;
  return <section className="revenue" aria-labelledby="revenue-title">
    <h2 id="revenue-title">Creator revenue calculator</h2>
    <p>Explore hypothetical proceeds from a one-time marketplace purchase.</p>
    <div className="revenue-grid">
      <div className="revenue-controls">
        <label><span>Purchases</span><output>{purchases}</output><input type="range" aria-label="Purchases" min="0" max="2000" step="25" value={purchases} onChange={e => setPurchases(Number(e.target.value))} /></label>
        <label><span>One-time price</span><output>{currency.format(price)}</output><input type="range" aria-label="One-time price" min="1" max="100" value={price} onChange={e => setPrice(Number(e.target.value))} /></label>
        <label><span>Illustrative marketplace fee</span><output>{fee}%</output><input type="range" aria-label="Illustrative marketplace fee" min="0" max="30" value={fee} onChange={e => setFee(Number(e.target.value))} /></label>
      </div>
      <dl className="revenue-results" aria-live="polite">
        <div><dt>Gross sales</dt><dd>{currency.format(gross)}</dd></div>
        <div><dt>Creator proceeds</dt><dd>{currency.format(gross * (100 - fee) / 100)}</dd></div>
      </dl>
    </div>
    <p className="revenue-note">Illustrative estimates exclude taxes, payment processing, refunds and other costs. Marketplace solutions may be free or offer one-time purchases.</p>
  </section>;
}
function Trust() {
  return <><Intro label="Trust & Security" title="Your work. Your data. Your choice." copy="Privacy, user control and portability guide how GigDock connects your work and tools." />
    <section className="shell section"><div className="feature-grid">{trust.map(([icon,title,copy]) => <article key={title}><span className={"app-icon palette-"+icon}><Icon name={icon} /></span><h2>{title}</h2><p>{copy}</p></article>)}</div>
      <p className="trust-note">These principles describe the intended platform experience. Features may vary while GigDock is in preview.</p>
    </section></>;
}
function Detail({ id }) {
  const item = products.find(p => p[0] === id);
  if (!item) return <Intro label="Marketplace" title="Solution unavailable." copy="Explore the available solution listings."><Primary href="#marketplace">Marketplace</Primary></Intro>;
  const [, name, icon, audience, copy, status] = item;
  return <><Intro label={status ? "Marketplace concept" : audience === "Both" ? "Entertainment & freelance" : audience} title={name} copy={copy}>
    <div className="actions"><Primary href="#marketplace" variant="outline">Back to Marketplace</Primary></div></Intro>
    <section className="shell section detail-section"><span className={"app-icon palette-"+icon}><Icon name={icon} size={30} /></span>
      <div><h2>{status ? "Explore the concept" : "Built around your work"}</h2><p>{status ? "This illustrative listing shows a possible independent solution." : "Discover related tools or sign in to see the tools available in your Workspace."}</p>
      {!status && <Primary href="/workspace" variant="quiet">Open Workspace</Primary>}</div></section></>;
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
    detail:<Detail id={route.id} />, my:<Intro label="Workspace" title="Your solutions." copy="Sign in to open your tools and manage your work."><Primary href="/workspace">Open Workspace</Primary></Intro> };
  return <><a href="#main-content" className="skip" onClick={event => { event.preventDefault(); content.current?.focus(); }}>Skip to content</a><Header view={route.view} menu={menu} setMenu={setMenu} />
    <main id="main-content" tabIndex={-1} ref={content} key={route.view + (route.id ?? "")}>{views[route.view]}</main><Footer /></>;
}
