import { jsPDF } from 'jspdf'
import { exerciseById, sideOf, topTarget, type EquipmentId, type Exercise } from '../data'
import { startAngle } from '../demos/DemoView'
import { highlightsFor } from '../demos/highlights'
import { motions } from '../demos/motions'
import { bodyAt } from '../demos/pose'
import { loadStage, type DemoStage } from '../demos/stage'
import { setText, showingGear } from '../exercises/gear'
import { useStore } from '../state/store'
import { amountText, goals, weightText, type Goal } from './goals'
import { blockNames, blockSeconds, dayName, daySeconds, itemsOf, minutes, mostlyWorks, restOf, restText, setsIn, WARM_UP, type Block, type Day, type Step } from './plan'

/** As wide as a phone, so it reads without zooming. Each day is one page, as tall as it needs to be. */
const WIDTH = 390
const EDGE = 20
const PAD = 14
const PICTURE = 68
const INK = '#15171a'
const SOFT = '#5d636b'
const LINE = '#d5d8dc'
const PANEL = '#f1f2f4'

export const pdfName = (days: Day[]) => {
  const name = days.length === 1 ? dayName(days[0]!) : 'My week'
  return `${name.replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/^[\s.]+|\s+$/g, '') || 'My week'}.pdf`
}

export async function planPdf(days: Day[], goal: Goal): Promise<Blob> {
  // Without 3D there are no pictures, and the plan is still worth having.
  const stage = await loadStage().catch(() => null)
  const full = days.filter((d) => d.blocks.length)
  const heights = full.map((d) => drawDay(new jsPDF({ unit: 'pt', format: [WIDTH, 2000] }), d, goal, null))
  // jsPDF turns a page on its side unless the orientation agrees with its size.
  const page = (height: number) => ({ format: [WIDTH, height], orientation: WIDTH > height ? ('l' as const) : ('p' as const) })
  const doc = new jsPDF({ unit: 'pt', compress: true, ...page(heights[0]!) })
  doc.setProperties({ title: full.length === 1 ? dayName(full[0]!) : 'My week' })
  full.forEach((day, i) => {
    const { format, orientation } = page(heights[i]!)
    if (i) doc.addPage(format, orientation)
    drawDay(doc, day, goal, stage)
  })
  return doc.output('blob')
}

/** Draws a day and returns how tall it came out. */
function drawDay(doc: jsPDF, day: Day, goal: Goal, stage: DemoStage | null): number {
  const names = blockNames(day)
  const right = WIDTH - EDGE
  let y = 40

  y = heading(doc, dayName(day), y)
  const sets = setsIn(day)
  y = text(doc, `About ${minutes(daySeconds(day, goal))}, ${sets} ${sets === 1 ? 'set' : 'sets'}`, EDGE, y + 4, { size: 14, width: right - EDGE })
  y = text(doc, `Works mostly: ${mostlyWorks(itemsOf(day), 4)}`, EDGE, y + 2, { size: 12, color: SOFT, width: right - EDGE })
  y = text(doc, `Goal: ${goals[goal].label.toLowerCase()}. ${goals[goal].weight}`, EDGE, y + 2, { size: 12, color: SOFT, width: right - EDGE })
  y = text(doc, `Start with a ${WARM_UP / 60} minute warm-up.`, EDGE, y + 2, { size: 12, color: SOFT, width: right - EDGE })
  y += 14

  for (const block of day.blocks) {
    const name = names.get(block.id)
    if (name) {
      const height = drawBlock(null, doc, block, goal, name, y, stage)
      doc.setFillColor(PANEL).roundedRect(EDGE - 8, y, WIDTH - 2 * EDGE + 16, height, 10, 10, 'F')
      drawBlock(doc, doc, block, goal, name, y, stage)
      y += height + 14
    } else {
      y = drawStep(doc, doc, block.steps[0]!, goal, y, stage, single(block, goal)) + 8
      doc.setDrawColor(LINE).setLineWidth(0.75).line(EDGE, y, right, y)
      y += 8
    }
  }

  y = text(doc, 'Times are estimates. General fitness information, not medical advice.', EDGE, y + 8, { size: 9, color: SOFT, width: right - EDGE })
  y = text(doc, 'Pictures: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. Simplified and posed for this app.', EDGE, y + 2, { size: 9, color: SOFT, width: right - EDGE })
  return y + 24
}

const single = (block: Block, goal: Goal) => {
  const rest = restOf(block, goal)
  return { sets: block.sets, note: block.sets > 1 && rest ? `Rest ${restText(rest)} between sets` : '' }
}

/** With no `out` it only measures, so the panel behind can be drawn first. */
function drawBlock(out: jsPDF | null, doc: jsPDF, block: Block, goal: Goal, name: string, top: number, stage: DemoStage | null): number {
  let y = top + PAD
  const width = WIDTH - 2 * EDGE
  y = text(doc, `${name}: ${block.sets} ${block.sets === 1 ? 'round' : 'rounds'}`, EDGE, y, { size: 17, bold: true, width, hidden: !out })
  const pause = restOf(block, goal)
  const rest = block.sets === 1 ? 'Do these back to back.' : `Do one set of each, back to back. ${pause ? `Rest ${restText(pause)}, then go again.` : 'Then go again with no rest.'}`
  y = text(doc, `${rest} About ${minutes(blockSeconds(block, goal))}.`, EDGE, y + 2, { size: 12, color: SOFT, width, hidden: !out }) + 8
  block.steps.forEach((step, i) => {
    if (i) {
      if (out) out.setDrawColor(LINE).setLineWidth(0.75).line(EDGE, y + 4, WIDTH - EDGE, y + 4)
      y += 8
    }
    y = drawStep(out, doc, step, goal, y, stage) + 4
  })
  return y + PAD - 6 - top
}

function drawStep(out: jsPDF | null, doc: jsPDF, step: Step, goal: Goal, top: number, stage: DemoStage | null, alone?: { sets: number; note: string }): number {
  const e = exerciseById.get(step.exerciseId)!
  const { equipment } = useStore.getState()
  const gear = showingGear(e, equipment, null)
  const left = WIDTH - EDGE - 2 * PICTURE - 4
  const width = left - EDGE - 10
  const hidden = !out
  const amount = amountText(e, goal)
  // Only where it differs from the advice at the top of the page.
  const tip = weightText(e, goal)
  let y = text(doc, e.name, EDGE, top + 2, { size: 14, bold: true, width, hidden })
  y = text(doc, alone ? `${alone.sets} ${alone.sets === 1 ? 'set' : 'sets'} of ${amount}` : amount, EDGE, y + 1, { size: 15, width, hidden })
  y = text(doc, setText(gear), EDGE, y + 1, { size: 11, color: SOFT, width, hidden })
  if (tip !== goals[goal].weight) y = text(doc, tip, EDGE, y + 1, { size: 11, color: SOFT, width, hidden })
  if (alone?.note) y = text(doc, alone.note, EDGE, y + 1, { size: 11, color: SOFT, width, hidden })
  if (out && stage) {
    const paper = alone ? '#ffffff' : PANEL
    pictures(stage, e, gear, paper).forEach((data, i) => out.addImage(data, 'JPEG', left + i * (PICTURE + 4), top + 2, PICTURE, PICTURE))
  }
  return Math.max(y, top + PICTURE + 4)
}

/** The start of the movement and the moment furthest from it. */
function pictures(stage: DemoStage, e: Exercise, gear: EquipmentId[], paper: string): string[] {
  const motion = motions[e.demo]!
  const marks = (phase: number) => {
    const s = bodyAt(motion, phase, gear)
    return [s.pelvis, s.head, s.left.grip, s.right.grip, s.left.ankle, s.right.ankle, s.left.knee, s.right.knee]
  }
  const start = marks(0)
  let far = { phase: 0.5, distance: 0 }
  for (let i = 1; i < 16; i++) {
    const distance = marks(i / 16).reduce((sum, p, k) => sum + p.distanceTo(start[k]!), 0)
    if (distance > far.distance + 1e-3) far = { phase: i / 16, distance }
  }
  const from = sideOf(topTarget(e))
  return [0, far.phase].map((phase) => {
    const size = PICTURE * 4
    const shot = Object.assign(document.createElement('canvas'), { width: size, height: size })
    stage.draw(shot, { demo: e.demo, gear, highlights: highlightsFor(e), phase, azimuth: startAngle(e.demo, from, gear), elevation: 12 })
    const framed = Object.assign(document.createElement('canvas'), { width: size, height: size })
    const ctx = framed.getContext('2d')!
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, size, size)
    ctx.beginPath()
    ctx.roundRect(0, 0, size, size, size * 0.1)
    ctx.clip()
    ctx.drawImage(shot, 0, 0)
    return framed.toDataURL('image/jpeg', 0.85)
  })
}

interface TextStyle {
  size: number
  width: number
  bold?: boolean
  color?: string
  /** Measure only. */
  hidden?: boolean
}

/** Writes wrapped text below `top` and returns where it ends. */
function text(doc: jsPDF, words: string, x: number, top: number, { size, width, bold, color = INK, hidden }: TextStyle): number {
  doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color)
  const lines = doc.splitTextToSize(words, width) as string[]
  const step = size * 1.28
  if (!hidden) lines.forEach((line, i) => doc.text(line, x, top + size * 0.95 + i * step))
  return top + lines.length * step
}

/** The day's name is the person's own words, so it may use letters or emoji that the PDF's font lacks. */
function heading(doc: jsPDF, name: string, top: number): number {
  const width = WIDTH - 2 * EDGE
  if (/^[\x20-\x7e\xa0-\xff]*$/.test(name)) return text(doc, name, EDGE, top - 14, { size: 27, bold: true, width })
  const scale = 4
  const canvas = Object.assign(document.createElement('canvas'), { width: width * scale, height: 36 * scale })
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = INK
  ctx.font = `bold ${27 * scale}px Helvetica, Arial, sans-serif`
  ctx.textBaseline = 'middle'
  ctx.fillText(name, 0, canvas.height / 2, canvas.width)
  doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', EDGE, top - 14, width, 36)
  return top + 22
}
