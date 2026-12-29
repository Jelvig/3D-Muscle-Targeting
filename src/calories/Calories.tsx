import { useState, type ReactNode } from 'react'
import { load, save } from '../lib/storage'
import { ACTIVITIES, activities, AIMS, aims, estimate, INCH, LB, LIMITS, TYPICAL, within, type Activity, type Aim, type Estimate, type Range, type Sex } from './estimate'

const KEY = 'muscle-atlas-calories'

/** Numbers stay as typed, so half-finished ones are fine. */
interface Form {
  units: 'us' | 'metric'
  sex: Sex | null
  feet: string
  inches: string
  cm: string
  pounds: string
  kg: string
  aim: Aim
  age: string
  activity: Activity
}

const EMPTY: Form = { units: 'us', sex: null, feet: '', inches: '', cm: '', pounds: '', kg: '', aim: 'maintain', age: '', activity: TYPICAL.activity }

function loadForm(): Form {
  const saved = load(KEY) as Partial<Form> | null
  if (!saved || typeof saved !== 'object') return EMPTY
  const text = (k: 'feet' | 'inches' | 'cm' | 'pounds' | 'kg' | 'age') => (typeof saved[k] === 'string' ? saved[k] : '')
  return {
    units: saved.units === 'metric' ? 'metric' : 'us',
    sex: saved.sex === 'male' || saved.sex === 'female' ? saved.sex : null,
    feet: text('feet'), inches: text('inches'), cm: text('cm'), pounds: text('pounds'), kg: text('kg'), age: text('age'),
    aim: AIMS.find((a) => a === saved.aim) ?? EMPTY.aim,
    activity: ACTIVITIES.find((a) => a === saved.activity) ?? EMPTY.activity,
  }
}

const number = (text: string) => (text.trim() === '' ? NaN : Number(text))
const short = (n: number) => String(Math.round(n * 10) / 10)

const heightOf = (f: Form) => (f.units === 'metric' ? number(f.cm) : (number(f.feet) * 12 + (f.inches === '' ? 0 : number(f.inches))) * INCH)
const weightOf = (f: Form) => (f.units === 'metric' ? number(f.kg) : number(f.pounds) * LB)

/** The other units, with the numbers carried over. */
function switchUnits(f: Form, units: Form['units']): Form {
  if (units === f.units) return f
  const [height, weight] = [heightOf(f), weightOf(f)]
  const inches = Math.round(height / INCH)
  if (units === 'metric') return { ...f, units, cm: height ? String(Math.round(height)) : '', kg: weight ? short(weight) : '' }
  return { ...f, units, feet: height ? String(Math.floor(inches / 12)) : '', inches: height ? String(inches % 12) : '', pounds: weight ? short(weight / LB) : '' }
}

const choice = (on: boolean) => (on ? 'bg-ink text-ground' : 'text-muted hover:bg-raised hover:text-ink')

/** A general guide to calories, protein, fat and carbs. */
export function Calories() {
  const [form, setForm] = useState(loadForm)
  const change = (next: Partial<Form> | Form) => {
    const all = { ...form, ...next }
    setForm(all)
    save(KEY, all)
  }
  const [heightCm, weightKg, age] = [heightOf(form), weightOf(form), number(form.age)]
  const ageOk = form.age === '' || within(age, LIMITS.age)
  const ready = form.sex !== null && within(heightCm, LIMITS.heightCm) && within(weightKg, LIMITS.weightKg) && ageOk
  const result = ready ? estimate({ sex: form.sex!, heightCm, weightKg, aim: form.aim, activity: form.activity, ...(form.age && { age }) }) : null
  const us = form.units === 'us'

  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-8 p-4 pb-10 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:py-10">
        <form className="space-y-6" onSubmit={(e) => e.preventDefault()} aria-label="About you">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="wide text-2xl leading-tight font-bold">Daily calories</h2>
            <Choices label="Units" small options={[['us', 'lb, ft'], ['metric', 'kg, cm']]} value={form.units} onPick={(units) => change(switchUnits(form, units))} />
          </div>
          <Field label="Sex">
            <Choices label="Sex" options={[['male', 'Male'], ['female', 'Female']]} value={form.sex} onPick={(sex) => change({ sex })} />
          </Field>
          <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
            <Field label="Height" error={problem(us ? form.feet : form.cm, heightCm, LIMITS.heightCm, 'height')}>
              <div className="flex gap-2">
                {us ? (
                  <>
                    <Amount name="Height, feet" unit="ft" value={form.feet} onChange={(feet) => change({ feet })} />
                    <Amount name="Height, inches" unit="in" value={form.inches} onChange={(inches) => change({ inches })} />
                  </>
                ) : (
                  <Amount name="Height, centimeters" unit="cm" value={form.cm} onChange={(cm) => change({ cm })} />
                )}
              </div>
            </Field>
            <Field label="Weight" error={problem(us ? form.pounds : form.kg, weightKg, LIMITS.weightKg, 'weight')}>
              {us ? (
                <Amount name="Weight, pounds" unit="lb" value={form.pounds} onChange={(pounds) => change({ pounds })} />
              ) : (
                <Amount name="Weight, kilograms" unit="kg" value={form.kg} onChange={(kg) => change({ kg })} />
              )}
            </Field>
          </div>
          <Field label="Goal">
            <Choices label="Goal" options={AIMS.map((a) => [a, aims[a].label, aims[a].hint])} value={form.aim} onPick={(aim) => change({ aim })} />
          </Field>

          <div className="space-y-5 border-t border-line pt-5">
            <p className="text-[15px] leading-normal text-muted">Optional, for a closer estimate.</p>
            <Field label="Age" error={ageOk ? undefined : number(form.age) < 18 ? 'This guide is for adults, 18 and over.' : 'Check the age.'}>
              <div className="w-36"><Amount name="Age" unit="years" placeholder={String(TYPICAL.age)} value={form.age} onChange={(v) => change({ age: v })} /></div>
            </Field>
            <Field label="Activity">
              <Choices label="Activity" wrap options={ACTIVITIES.map((a) => [a, activities[a].label, activities[a].hint])} value={form.activity} onPick={(activity) => change({ activity })} />
            </Field>
          </div>
        </form>

        <section aria-label="Your daily guide" aria-live="polite" className="lg:pt-1">
          {result ? <Result result={result} form={form} /> : (
            <div className="grid min-h-56 place-items-center rounded-2xl bg-surface p-8 text-center text-[15px] leading-normal text-muted lg:min-h-80">
              <p className="max-w-xs">Add your sex, height and weight to see how much to eat in a day.</p>
            </div>
          )}
          <div className="mt-6 space-y-2 text-sm leading-normal text-muted">
            <p>
              This is a general guide, not medical advice. It can’t see how much of your weight is muscle or fat. Try it for two or three weeks and adjust by how your weight changes.
              Talk to a doctor or dietitian first if you are pregnant, have a health condition such as kidney disease or diabetes, or have had an eating disorder.
            </p>
            <p>
              Calories at rest come from the{' '}
              <a className="underline decoration-line underline-offset-2 hover:text-ink" href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noreferrer">Mifflin-St Jeor equation</a>. What you enter stays in this browser.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}

const problem = (typed: string, value: number, limits: readonly [number, number], what: string) => (typed.length > 1 || (what === 'height' && typed) ? (within(value, limits) ? undefined : `Check the ${what}.`) : undefined)

const PARTS = [
  { id: 'protein', label: 'Protein', color: '#6f9bff', perGram: 4 },
  { id: 'fat', label: 'Fat', color: '#f2c14e', perGram: 9 },
  { id: 'carbs', label: 'Carbs', color: '#4fc99a', perGram: 4 },
] as const

function Result({ result, form }: { result: Estimate; form: Form }) {
  const { calories, maintain, heldAtMaintain, low, proteinLowEnd } = result
  const total = PARTS.reduce((sum, p) => sum + result[p.id].middle * p.perGram, 0)
  const about = { protein: form.units === 'us' ? '0.8 to 1.2 g per pound of body weight' : '1.8 to 2.6 g per kg of body weight', fat: '30% to a third of your calories', carbs: 'The rest of your calories' }
  const assumed = [form.age === '' && `age ${TYPICAL.age}`, form.activity === TYPICAL.activity && 'light activity'].filter(Boolean)
  return (
    <div className="rounded-2xl bg-surface p-5 sm:p-7">
      <p className="text-[15px] text-muted">{heldAtMaintain ? 'To maintain' : `To ${aims[form.aim].label.toLowerCase()}`}, eat about</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="wide text-6xl leading-none font-bold tabular-nums">{calories.toLocaleString('en-US')}</span>
        <span className="text-lg font-medium">calories a day</span>
      </p>
      {form.aim !== 'maintain' && !heldAtMaintain && <p className="mt-2 text-[15px] text-muted">You burn about {maintain.toLocaleString('en-US')} a day.</p>}
      {heldAtMaintain && <Note>You are already light for your height, so this shows how to maintain. Talk to a doctor before losing weight.</Note>}
      {low && <Note>This is a low number of calories. Check with a doctor or dietitian before eating this little.</Note>}

      <div className="mt-6 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        {PARTS.map((p) => <div key={p.id} style={{ width: `${((result[p.id].middle * p.perGram) / total) * 100}%`, background: p.color }} />)}
      </div>
      <dl className="mt-2 divide-y divide-line">
        {PARTS.map((p) => (
          <div key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-4 py-3.5">
            <dt>
              <span className="flex items-center gap-2.5 text-lg leading-tight font-semibold"><span className="size-3 rounded-full" style={{ background: p.color }} />{p.label}</span>
              <span className="mt-0.5 block text-sm leading-snug text-muted">{about[p.id]}</span>
            </dt>
            <dd className="text-right">
              <span className="block text-xl leading-tight font-semibold tabular-nums">{span(result[p.id])}</span>
              <span className="text-sm text-muted tabular-nums">aim for {result[p.id].middle} g</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-sm leading-normal text-muted">
        The more protein and fat you eat, the fewer carbs fit.
        {proteinLowEnd && ' At your weight for your height, the low end of the protein range is plenty.'}
        {assumed.length > 0 && ` Based on ${assumed.join(' and ')}. Change ${assumed.length > 1 ? 'them' : 'it'} if that isn’t you.`}
      </p>
    </div>
  )
}

const span = ({ low, high }: Range) => `${low} to ${high} g`

const Note = ({ children }: { children: ReactNode }) => <p className="mt-3 rounded-lg bg-raised px-3.5 py-2.5 text-[15px] leading-normal">{children}</p>

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-1.5 text-sm font-medium text-muted">{label}</h3>
      {children}
      {error && <p role="alert" className="mt-1.5 text-sm">{error}</p>}
    </div>
  )
}

function Amount({ name, unit, value, placeholder, onChange }: { name: string; unit: string; value: string; placeholder?: string; onChange: (value: string) => void }) {
  return (
    <label className="flex min-h-12 min-w-0 flex-1 items-center rounded-lg bg-surface pr-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-tendon">
      <input
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        aria-label={name}
        autoComplete="off"
        maxLength={5}
        className="min-h-12 w-full min-w-0 bg-transparent pl-3.5 text-lg font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-muted"
        onChange={(e) => onChange(e.target.value.replace(',', '.').replace(/[^\d.]/g, ''))}
      />
      <span className="text-[15px] text-muted">{unit}</span>
    </label>
  )
}

interface ChoicesProps<T extends string> {
  label: string
  options: (readonly [T, string, string?])[]
  value: T | null
  small?: boolean
  /** Two to a row, for options with longer hints. */
  wrap?: boolean
  onPick: (value: T) => void
}

function Choices<T extends string>({ label, options, value, small, wrap, onPick }: ChoicesProps<T>) {
  return (
    <div role="group" aria-label={label} className={`gap-1 rounded-xl bg-surface p-1 ${wrap ? 'grid grid-cols-2' : 'flex'} ${small ? 'w-fit' : ''}`}>
      {options.map(([id, name, hint]) => (
        <button key={id} type="button" aria-pressed={value === id} className={`rounded-lg px-3 leading-tight ${small ? 'min-h-9 text-sm font-medium' : 'min-h-12 flex-1 py-1.5 text-[15px] font-semibold'} ${hint ? 'text-left' : ''} ${choice(value === id)}`} onClick={() => onPick(id)}>
          {name}
          {hint && <span className="mt-0.5 block text-[13px] font-normal opacity-80">{hint}</span>}
        </button>
      ))}
    </div>
  )
}
