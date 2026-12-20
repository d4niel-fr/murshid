/** The workspace's shape while the day loads: rail, top bar, greeting, next task, week and the side column. */
export function WorkspaceSkeleton({ label, ar }: { label: string; ar: boolean }) {
  const bar = (w: string, h = 10) => <i className="sk" style={{ width: w, height: h }} />;
  return (
    <div className="mp mw wsk" dir={ar ? 'rtl' : 'ltr'} aria-busy="true">
      <h1 className="sr-only" role="status">{label}</h1>
      <aside className="wsk-rail" aria-hidden="true">
        <i className="sk wsk-logo" />
        {[72, 60, 64, 70, 84].map((w, n) => (
          <span key={n} className="wsk-nav">
            <i className="sk wsk-dot" />
            {bar(`${w}%`)}
          </span>
        ))}
      </aside>
      <div className="wsk-body" aria-hidden="true">
        <header className="wsk-head">
          {bar('160px', 14)}
          <span className="wsk-icons">
            {[0, 1, 2, 3].map((n) => <i key={n} className="sk wsk-dot" />)}
          </span>
        </header>
        <main className="wsk-main">
          <section className="sk wsk-hero">
            {bar('34%', 22)}
            {bar('24%', 18)}
            {bar('30%')}
          </section>
          <div className="wsk-cols">
            <div className="wsk-stack">
              <section className="wsk-card">
                {bar('38%')}
                {bar('62%', 18)}
                {bar('48%')}
                <span className="wsk-row">{bar('118px', 40)}{bar('118px', 40)}{bar('118px', 40)}</span>
              </section>
              <section className="wsk-card">
                {bar('28%', 14)}
                <span className="wsk-days">{[0, 1, 2, 3, 4, 5, 6].map((n) => <i key={n} className="sk" />)}</span>
                {bar('100%', 44)}
                {bar('100%', 44)}
              </section>
            </div>
            <div className="wsk-stack">
              <section className="wsk-card">
                {bar('44%', 14)}
                {bar('80%')}
                {bar('100%', 38)}
                {bar('100%', 38)}
              </section>
              <section className="wsk-card">
                {bar('30%')}
                {bar('52%', 18)}
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
