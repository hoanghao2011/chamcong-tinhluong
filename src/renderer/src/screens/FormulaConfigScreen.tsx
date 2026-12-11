import { useState } from 'react'
import { ParametersTab } from './formulaConfig/ParametersTab'
import { TaxBracketsTab } from './formulaConfig/TaxBracketsTab'
import { PayrollComponentsTab } from './formulaConfig/PayrollComponentsTab'

type SubTab = 'parameters' | 'taxBrackets' | 'components'

export function FormulaConfigScreen(): JSX.Element {
  const [tab, setTab] = useState<SubTab>('parameters')

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Cấu hình công thức lương</h1>
      <div className="mt-4 flex gap-2 border-b">
        {(
          [
            { key: 'parameters', label: 'Tham số' },
            { key: 'taxBrackets', label: 'Bậc thuế' },
            { key: 'components', label: 'Công thức lương' }
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm ${
              tab === t.key ? 'border-b-2 border-blue-600 font-medium text-blue-600' : 'text-gray-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {tab === 'parameters' && <ParametersTab />}
        {tab === 'taxBrackets' && <TaxBracketsTab />}
        {tab === 'components' && <PayrollComponentsTab />}
      </div>
    </div>
  )
}
