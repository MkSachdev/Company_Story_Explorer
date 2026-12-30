import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ingestDataset, MAX_FILINGS } from '../lib/ingest'
import type { ValidatedDocument } from '../types'

const MAX_INPUT_BYTES = 2 * 1024 * 1024

interface InputPanelProps {
  onLoad: (document: ValidatedDocument) => void
  onReset: () => void
  sourceLabel: string
}

export function InputPanel({ onLoad, onReset, sourceLabel }: InputPanelProps) {
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string; errors?: string[] } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function analyze() {
    if (!text.trim()) {
      setMessage({ kind: 'error', text: 'Paste JSON or choose a file first. The current dataset is still loaded.' })
      return
    }
    if (new Blob([text]).size > MAX_INPUT_BYTES) {
      setMessage({ kind: 'error', text: 'This JSON is larger than 2 MB. Choose a smaller filing export or use the bundled sample.' })
      return
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch (error) {
      setMessage({ kind: 'error', text: `Invalid JSON: ${error instanceof Error ? error.message : 'could not parse the input'}` })
      return
    }
    const result = ingestDataset(parsed)
    if (!result.ok) {
      setMessage({ kind: 'error', text: `We could not read this dataset (${result.errors.length} issue${result.errors.length === 1 ? '' : 's'}).`, errors: result.errors })
      return
    }
    if (result.document.filings.length === 0) {
      setMessage({ kind: 'success', text: `Loaded ${result.document.company}, but it has no filings. The page will show an empty state.`, errors: [`The dataset has 0 of a maximum ${MAX_FILINGS.toLocaleString('en-IN')} filing rows.`] })
    } else {
      setMessage({ kind: 'success', text: `Loaded ${result.document.company} · ${result.document.filings.length} filings. Processed locally; nothing was uploaded.` })
    }
    onLoad(result.document)
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setMessage(null)
    if (file.size > MAX_INPUT_BYTES) {
      setText('')
      setMessage({ kind: 'error', text: `${file.name} is larger than 2 MB. Choose a smaller filing export.` })
      return
    }
    try {
      setText(await file.text())
    } catch {
      setMessage({ kind: 'error', text: 'The file could not be read. Try pasting the JSON instead.' })
    }
  }

  function reset() {
    setText('')
    setFileName('')
    setMessage(null)
    if (fileRef.current) fileRef.current.value = ''
    onReset()
  }

  return (
    <section className="input-panel section-shell" id="input" aria-labelledby="input-title">
      <div className="section-heading input-heading">
        <div>
          <p className="eyebrow">Your data, your browser</p>
          <h2 id="input-title">Inspect your own filings JSON</h2>
        </div>
        <span className="local-badge"><span aria-hidden="true">●</span> Local only</span>
      </div>
      <p className="section-intro">Paste a filing export or choose a JSON file. Nothing is sent to a server. The current view uses <strong>{sourceLabel}</strong>.</p>
      <div className="input-grid">
        <div className="input-controls">
          <label className="file-button" htmlFor="filings-file">Choose JSON file</label>
          <input ref={fileRef} id="filings-file" className="visually-hidden" type="file" accept="application/json,.json" onChange={chooseFile} />
          {fileName && <p className="file-name">Selected: {fileName}</p>}
          <label htmlFor="json-input">Or paste JSON</label>
          <textarea id="json-input" value={text} onChange={(event) => { setText(event.target.value); setMessage(null) }} placeholder={'{\n  "company": "Example Private Limited",\n  "filings": []\n}'} rows={7} spellCheck={false} />
          <div className="button-row">
            <button className="button primary" type="button" onClick={analyze}>Analyze JSON</button>
            <button className="button secondary" type="button" onClick={reset}>Restore sample</button>
          </div>
          <p className="fine-print">Limits: 2 MB and {MAX_FILINGS.toLocaleString('en-IN')} rows. Your file never leaves this browser.</p>
        </div>
        <div className="input-status" aria-live="polite">
          {message ? (
            <div className={`message ${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>
              <strong>{message.kind === 'error' ? 'Input needs attention' : 'Dataset loaded'}</strong>
              <p>{message.text}</p>
              {message.errors && message.errors.length > 0 && (
                <ul>{message.errors.slice(0, 6).map((error, index) => <li key={`${index}-${error}`}>{error}</li>)}{message.errors.length > 6 && <li>…and {message.errors.length - 6} more.</li>}</ul>
              )}
            </div>
          ) : (
            <div className="message neutral">
              <strong>No upload required</strong>
              <p>The sample story is ready. Add your own filings file to see its story here.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
