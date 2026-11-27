import { useApp } from '../store';
import { Ring } from '../components/Ring';
import { todayKey } from '../../domain/dates';
import { dayTotal } from '../../domain/diary';
import { macros } from '../../domain/calories';

export function Nutrition() {
  const { db } = useApp();
  const goal = macros(db.profile, db.kcalGoal);
  const eaten = dayTotal(db.diary, todayKey());

  return (
    <section class="screen">
      <div class="section-title">Питание</div>
      <div class="section-sub">калории, белки, жиры, углеводы</div>

      <div class="card">
        <div class="rings">
          <Ring value={eaten.k} max={goal.k} color="#0071e3" label="ккал" goal={goal.k} />
          <Ring value={eaten.p} max={goal.p} color="#34c759" label="белки" goal={goal.p} />
          <Ring value={eaten.f} max={goal.f} color="#ff9f0a" label="жиры" goal={goal.f} />
          <Ring value={eaten.c} max={goal.c} color="#bf5af2" label="углеводы" goal={goal.c} />
        </div>
      </div>

      <div class="card empty">
        <div class="big">🍽</div>
        <p>Дневник еды, база продуктов и сканер штрихкода появятся в спринте «Питание».</p>
      </div>
    </section>
  );
}
