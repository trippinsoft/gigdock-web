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

function Symbol({ name, size = 19 }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>;
}

const featuredTools = [
  ["extra", "ExtraJobs", "search", "Discover background casting opportunities.", "blue"],
  ["clients", "Client Manager", "work", "Keep client details and project history organized.", "mint"],
  ["calendar", "Work Calendar", "calendar", "See upcoming bookings, work dates and commitments together.", "blue"],
  ["gigs", "GigTrack", "work", "Keep bookings, work dates, hours and compensation together.", "mint"],
  ["finance", "Financial Insights", "chart", "See what you earned, what came in and what’s still outstanding.", "violet"],
  ["invoice", "Simple Invoicing", "file", "Prepare invoices for hours, deposits and project milestones.", "peach"],
];

function WorkspacePreview() {
  return <figure className="marketing-workspace">
    <div className="workspace-window" aria-hidden="true">
      <div className="window-header">
        <span><img src="/vision-site/shield.svg" alt="" width="19" height="21" /> My GigDock</span>
        <span className="window-avatar">J</span>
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
              <strong>Studio shoot</strong><span>Wed, Dec 16 · 8:00 AM</span>
            </div>
            <div className="workspace-widget money-widget">
              <div className="widget-label"><Symbol name="chart" size={15} /> Earned this month</div>
              <strong>$2,450</strong><span>$800 outstanding</span>
            </div>
            <div className="workspace-widget project-widget">
              <div className="widget-label"><Symbol name="work" size={15} /> Recent work</div>
              <div><span>Brand design project</span><small>In progress</small></div>
              <div><span>Commercial shoot</span><small>Completed</small></div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <figcaption>Illustrative Today workspace with upcoming work, earnings and recent projects.</figcaption>
  </figure>;
}

function PersonalizationPreview() {
  return <figure className="personalization-preview">
    <div className="personalization-canvas" aria-hidden="true">
      <div className="personalization-top"><span><img src="/vision-site/shield.svg" width="17" height="19" alt="" /> My workspace</span><Symbol name="drag" size={17} /></div>
      <div className="personalization-widget"><span className="marketing-icon tint-blue"><Symbol name="calendar" /></span><div><strong>Work Calendar</strong><small>Upcoming bookings and deadlines</small></div><Symbol name="drag" size={17} /></div>
      <div className="personalization-widget"><span className="marketing-icon tint-violet"><Symbol name="chart" /></span><div><strong>Financial Insights</strong><small>Earnings across all your work</small></div><Symbol name="drag" size={17} /></div>
      <div className="personalization-slot"><Symbol name="add" size={17} /> Space for another tool</div>
    </div>
    <div className="personalization-library" aria-hidden="true">
      <strong>Your toolkit</strong>
      <div><Symbol name="clock" size={16} /> Time Tracker <Symbol name="add" size={15} /></div>
      <div><Symbol name="file" size={16} /> Simple Invoicing <Symbol name="add" size={15} /></div>
      <div className="custom-tool"><Symbol name="ai" size={16} /> Your custom tool <Symbol name="add" size={15} /></div>
    </div>
    <figcaption>Illustrative view of choosing which tools to add to a workspace.</figcaption>
  </figure>;
}

function AiPreview() {
  return <figure className="marketing-conversation">
    <div className="marketing-conversation-title"><span className="marketing-icon tint-blue"><Symbol name="ai" /></span><strong>GigDock AI</strong><small>Example</small></div>
    <blockquote>How much did I earn this month, and who still owes me?</blockquote>
    <p>You earned <strong>$2,450</strong> across your gigs and freelance projects. Two payments are still outstanding.</p>
    <dl><div><dt>Brand design project</dt><dd>$600</dd></div><div><dt>Commercial shoot</dt><dd>$200</dd></div><div className="conversation-total"><dt>Total outstanding</dt><dd>$800</dd></div></dl>
    <figcaption>Illustrative conversation using fictional work records.</figcaption>
  </figure>;
}

function TextAction({ children, onClick }) {
  return <button type="button" className="marketing-action" onClick={onClick}>{children}<Symbol name="arrow" size={17} /></button>;
}

export default function WorkspaceMarketing({ go, open }) {
  return <main className="workspace-marketing">
    <section className="marketing-hero">
      <div className="marketing-shell marketing-hero-grid">
        <div className="marketing-hero-copy">
          
          <h1>Your all-in-one, customizable workspace for entertainment and freelance professionals.</h1>
          <p className="marketing-lead">From finding work and managing gigs and clients to tracking earnings, creating invoices and staying organized, GigDock brings specialized tools together in one place.</p>
          <TextAction onClick={() => go("marketplace")}>Explore tools</TextAction>
        </div>
        <WorkspacePreview />
      </div>
    </section>
    <section className="marketing-shell marketing-section" aria-labelledby="featured-heading">
      <div className="marketing-heading">
        <p className="marketing-kicker">Featured tools</p>
        <h2 id="featured-heading">Find work. Manage it. Get paid.</h2>
        <p>Start with the tools you need for the work you do. Explore a few of the specialized tools envisioned for GigDock.</p>
      </div>
      <div className="marketing-tool-list">
        {featuredTools.map(([id, name, icon, description, color]) => <button type="button" className="marketing-tool" key={id} onClick={() => open(id)}>
          <span className={"marketing-icon tint-" + color}><Symbol name={icon} /></span>
          <span><strong>{name}</strong><small>{description}</small></span>
          <span className="marketing-tool-arrow"><Symbol name="arrow" size={18} /></span>
        </button>)}
      </div>
      <TextAction onClick={() => go("marketplace")}>Explore all tools</TextAction>
    </section>
    <section className="marketing-personalization" aria-labelledby="personalize-heading">
      <div className="marketing-shell marketing-section marketing-split">
        <div className="marketing-heading">
          <p className="marketing-kicker">Make it yours</p>
          <h2 id="personalize-heading">A workspace that changes with your work.</h2>
          <p>You can personalize your workspace by adding the tools you need or even creating custom tools as your professional needs change.</p>
        </div>
        <PersonalizationPreview />
      </div>
    </section>
    <section className="marketing-shell marketing-section marketing-split" aria-labelledby="marketing-ai-heading">
      <div className="marketing-heading">
        <p className="marketing-kicker">GigDock AI</p>
        <h2 id="marketing-ai-heading">Need an answer? Just ask.</h2>
        <p>Ask questions about your gigs, earnings and payments in everyday language.</p>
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
  </main>;
}
