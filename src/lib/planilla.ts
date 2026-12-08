import type { TurnosData } from '../types'
import { aplicarCiclo } from './turnos'

export interface MiembroRoster {
  id: string
  nombre: string
  datos: TurnosData
  cargo?: string
  empresa?: string
  /** Miembro virtual (sin app): se le aplica su ciclo a la planilla automáticamente */
  virtual?: {
    cicloId: string
    fechaInicio: string
  }
}

// Los virtuales no guardan datos por día: el patrón se calcula solo para el mes visible
function datosDeMiembro(m: MiembroRoster, year: number, month: number): TurnosData {
  if (!m.virtual) return m.datos || {}
  return aplicarCiclo({}, year, month, {
    fechaInicio: m.virtual.fechaInicio,
    cicloId: m.virtual.cicloId,
  })
}

export type PlanillaCelda = 'D' | 'N' | 'DN' | 'V' | 'AD' | ''

export interface FilaPlanilla {
  miembroId: string
  nombre: string
  cargo?: string
  empresa?: string
  celdas: PlanillaCelda[]
}

export interface PlanillaMes {
  year: number
  month: number
  totalDias: number
  primerDiaSemana: number
  filas: FilaPlanilla[]
}

export function celdaDeDia(datos: TurnosData | undefined, year: number, month: number, day: number): PlanillaCelda {
  const d = datos?.[year]?.[month]?.[day]
  if (!d) return ''
  if (d.tipo === 'vacaciones') return 'V'
  if (d.tipo === 'administrativo') return 'AD'
  const t = d.turnos || []
  const ehNoche = t.includes('noche')
  const ehDia = t.includes('dia')
  if (ehNoche && ehDia) return 'DN'
  if (ehNoche) return 'N'
  if (ehDia) return 'D'
  return ''
}

// Matriz de turnos: filas = trabajadores (ordenados por nombre), columnas = días del mes
export function construirPlanilla(miembros: MiembroRoster[], year: number, month: number): PlanillaMes {
  const totalDias = new Date(year, month + 1, 0).getDate()
  const primerDiaSemana = new Date(year, month, 1).getDay()
  const filas: FilaPlanilla[] = [...miembros]
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
    .map((m) => ({
      miembroId: m.id,
      nombre: m.nombre,
      cargo: m.cargo,
      empresa: m.empresa,
      celdas: Array.from({ length: totalDias }, (_, i) =>
        celdaDeDia(datosDeMiembro(m, year, month), year, month, i + 1)
      ),
    }))
  return { year, month, totalDias, primerDiaSemana, filas }
}

// Quién trabaja cada día (turnos día/noche o presencia) — útil para el resumen impreso
export interface DiaResumen {
  dia: number
  numeros: number
  turnos: number
  conTurno: string[]
  numero: string[]
}

export function resumenPorDia(planilla: PlanillaMes): DiaResumen[] {
  const resumen: DiaResumen[] = Array.from({ length: planilla.totalDias }, (_, i) => ({
    dia: i + 1,
    numeros: 0,
    turnos: 0,
    conTurno: [],
    numero: [],
  }))
  for (const fila of planilla.filas) {
    fila.celdas.forEach((celda, i) => {
      if (!celda) return
      const nombre = fila.nombre.split(' ')[0] || fila.nombre
      resumen[i].conTurno.push(fila.nombre)
      resumen[i].numero.push(nombre)
      if (celda === 'D' || celda === 'N' || celda === 'DN') resumen[i].turnos++
    })
  }
  return resumen
}

// Días del mes sin turnos asignados (posible falta de cobertura/relevo).
export function diasSinCobertura(planilla: PlanillaMes): number[] {
  const resumen = resumenPorDia(planilla)
  return resumen.filter((r) => r.turnos === 0).map((r) => r.dia)
}

// Días donde ningún miembro del equipo está presente (todos de descanso/ausente).
export function diasSinNadie(planilla: PlanillaMes): number[] {
  return resumenPorDia(planilla)
    .filter((r) => r.conTurno.length === 0)
    .map((r) => r.dia)
}

// Exporta la planilla a CSV (compatible Excel). Usa ; como separador.
function celdaCSV(valor: unknown): string {
  const texto = String(valor ?? '')
  const seguro = /^[=+\-@]/.test(texto) ? `'${texto}` : texto
  return /[;"\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro
}

export function planillaACSV(planilla: PlanillaMes): string {
  const headers = ['Trabajador', ...Array.from({ length: planilla.totalDias }, (_, i) => i + 1)]
  const filas = planilla.filas.map((f) => [f.nombre, ...f.celdas.map((c) => c || '')])
  return [headers, ...filas].map((r) => r.map(celdaCSV).join(';')).join('\r\n')
}

// Descarga la planilla como archivo .csv en el navegador.
export function descargarPlanillaCSV(planilla: PlanillaMes, nombreEquipo: string): void {
  const csv = planillaACSV(planilla)
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `planilla-${nombreEquipo || 'equipo'}-${planilla.year}-${planilla.month + 1}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}