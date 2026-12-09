import type { ComponentType } from 'react'
import type { FormSchema, Highlight, QueryResult, SlotDef, WidgetSpec } from '@dashboard/core'
import type { InteractionEvent } from '@dashboard/core'

/** 위젯 컴포넌트가 받는 props. 데이터 로딩·필터 계산은 뷰어가 끝내고 결과만 넘긴다. */
export type WidgetProps<TOptions = Record<string, unknown>> = {
  widget: WidgetSpec & { options: TOptions }
  /** 바인딩이 없는 위젯(텍스트·이미지)은 undefined */
  data?: QueryResult
  status: 'idle' | 'loading' | 'success' | 'error'
  /** 이전 데이터를 보여주면서 새로 불러오는 중 */
  isFetching: boolean
  error?: Error
  highlights: Highlight[]
  /** 이 위젯에서 클릭해 선택한 값. 비어 있으면 선택 없음 */
  selections: Highlight[]
  /** 인터랙션 소스 이벤트. datum은 클릭된 행 */
  emit: (event: InteractionEvent, datum: Record<string, unknown>) => void
}

export type WidgetDefinition<TOptions = Record<string, unknown>> = {
  type: string
  component: ComponentType<WidgetProps<TOptions>>
  /** 옵션 검증(zod 등 safeParse를 가진 객체). 실패하면 위젯 자리에 오류를 보여준다. */
  optionsSchema?: { safeParse(v: unknown): { success: boolean; error?: unknown } }
  /** 편집기에 보이는 이름 */
  label?: string
  /** 편집기 옵션 자동 폼(JSON Schema + FormMeta). toFormSchema(optionsSchema)로 만든다 */
  optionsForm?: FormSchema
  /**
   * 현재 옵션 기준 슬롯 정의(편집기 데이터 탭). 차트 종류를 바꾸면 슬롯도 바뀌므로 템플릿이 아니라 위젯이 정한다.
   * 없으면 데이터 바인딩이 없는 위젯으로 본다.
   */
  slotsFor?: (options: TOptions) => SlotDef[]
  /** 이 위젯이 emit하는 인터랙션 이벤트(편집기 연동 탭). 없으면 연동 소스가 될 수 없다 */
  events?: InteractionEvent[]
}

export type WidgetRegistry = {
  get(type: string): WidgetDefinition | undefined
  list(): WidgetDefinition[]
}

// 옵션 타입이 위젯마다 달라 배열에 섞으려면 any가 필요하다(props 반공변성).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyWidgetDefinition = WidgetDefinition<any>

/**
 * 위젯 레지스트리. 전역 싱글턴이 아니라 Provider에 주입하는 값이다
 * (한 페이지의 대시보드마다 다른 위젯 세트를 쓸 수 있고, 테스트 간 오염이 없다).
 */
export function createWidgetRegistry(defs: AnyWidgetDefinition[] = []): WidgetRegistry {
  const map = new Map<string, WidgetDefinition>()
  for (const d of defs) {
    if (map.has(d.type)) throw new Error(`위젯 type 중복 등록: ${d.type}`)
    map.set(d.type, d as WidgetDefinition)
  }
  return {
    get: (type) => map.get(type),
    list: () => [...map.values()],
  }
}

/** 타입 추론용 헬퍼: defineWidget<MyOptions>({ type, component }) */
export function defineWidget<TOptions = Record<string, unknown>>(def: WidgetDefinition<TOptions>): WidgetDefinition<TOptions> {
  return def
}
