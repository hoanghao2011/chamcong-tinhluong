import { useEffect, useState } from 'react'

interface NumberInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number | null
  onChange: (value: number | null) => void
  allowEmpty?: boolean
}

function normalize(raw: string): string {
  if (raw === '') return raw
  const negative = raw.startsWith('-')
  const body = negative ? raw.slice(1) : raw
  const [intPart, ...rest] = body.split('.')
  const trimmedInt = intPart.replace(/^0+(?=\d)/, '')
  const normalized = [trimmedInt || '0', ...rest].join('.')
  return negative ? `-${normalized}` : normalized
}

export function NumberInput({ value, onChange, allowEmpty = false, ...rest }: NumberInputProps): JSX.Element {
  const [text, setText] = useState(value === null ? '' : String(value))

  useEffect(() => {
    const numericText = text === '' || text === '-' ? null : Number(text)
    if (numericText !== value) {
      setText(value === null ? '' : String(value))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return (
    <input
      {...rest}
      type="number"
      value={text}
      onChange={(e) => {
        const raw = normalize(e.target.value)
        setText(raw)
        if (raw === '' || raw === '-') {
          onChange(allowEmpty ? null : 0)
          return
        }
        const parsed = Number(raw)
        if (!Number.isNaN(parsed)) onChange(parsed)
      }}
    />
  )
}
