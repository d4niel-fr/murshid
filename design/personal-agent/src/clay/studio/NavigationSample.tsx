import { useState } from 'react';
import { Sidebar } from '../navigation';
import { placeLabel, type Place, type Locale } from '../places';
import type { Role } from '../../Presence';

export function NavigationSample({ ar, l }: Locale) {
  const [compact, collapse] = useState(false);
  const [current, go] = useState<Place>('chat');
  const [role, select] = useState<Role>('student');
  const roles: [Role, string][] = [
    ['student', l('Student', 'طالب')],
    ['teacher', l('Teacher', 'معلم')],
    ['admin', l('Admin', 'مشرف')],
  ];
  return (
    <section className="studio-nav-sample" data-compact={compact}>
      <div className="studio-nav-edge">
        <Sidebar
          role={role}
          active={current}
          ar={ar}
          compact={compact}
          openCount={1}
          navigate={go}
          onCompact={() => collapse(!compact)}
        />
      </div>
      <div className="nav-sample-copy">
        <div className="studio-toggle" role="group" aria-label={l('Role', 'الدور')}>
          {roles.map(([key, name]) => (
            <button
              key={key}
              aria-pressed={key === role}
              onClick={() => {
                go('chat');
                select(key);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <h1 aria-live="polite">{placeLabel(current, ar)}</h1>
        <p>
          {l(
            'Choose a role, collapse the menu or select a destination to see its label. Navigation stays inside this example.',
            'اختر دورًا أو اطوِ القائمة أو اختر صفحة لرؤية اسمها. يبقى التنقّل داخل هذا المثال.',
          )}
        </p>
      </div>
    </section>
  );
}
