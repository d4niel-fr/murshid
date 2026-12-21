import { clock, type Slot } from '@murshid/core/compass';
import type { planImpact } from './proposals';
import { stamp, useDesk } from './workspace-kit';

type Moved = ReturnType<typeof planImpact>['moved'];
export function PlanImpact({ moved }: { moved: Moved }) {
  const { l, ar } = useDesk();
  if (!moved.length) return null;
  const slots = (list: Slot[]) =>
    list.map((b) => (
      <bdi dir="auto" key={b.date + b.at}>
        {stamp(b.date, ar)} ·{' '}
        <bdi dir="ltr">
          {clock(b.at)}–{clock(b.end)}
        </bdi>
      </bdi>
    ));
  return (
    <details open={moved.length <= 2} className="routine-moves">
      <summary>
        {l('Changes to existing work', 'التغييرات على المهام الحالية')} · {moved.length}
      </summary>
      <div className="routine-dates">
        {moved.map((item) => (
          <div key={item.id}>
            <strong>
              <bdi>{item.title}</bdi>
            </strong>
            <span>
              <span>{l('Before', 'سابقًا')}</span>
              {slots(item.before)}
            </span>
            <span>
              <span>{l('After', 'الآن')}</span>
              {item.after.length ? slots(item.after) : l('No replacement session', 'لا توجد جلسة بديلة')}
            </span>
          </div>
        ))}
      </div>
    </details>
  );
}
