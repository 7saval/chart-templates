import { createWidgetRegistry } from '@dashboard/react'
import { builtinWidgets } from '@dashboard/widgets'
import { gridWidget } from '@dashboard/grid'

// playground 위젯 세트 = 기본 위젯(@dashboard/widgets) + 그리드(@dashboard/grid). 임시 위젯은 모두 교체했다.
export const registry = createWidgetRegistry([...builtinWidgets, gridWidget])
