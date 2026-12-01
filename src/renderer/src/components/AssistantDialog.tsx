import { Check, ClipboardCopy, TriangleAlert, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { applyPlan, assistantContext, checkRequest, type Plan } from '@shared/assistant'
import { useStore } from '../store'

/** What was typed last time, so closing the dialog to look something up does not lose it. */
const kept = { wish: '', answer: '' }

/** Shows the first thing a request made, so the user sees what happened. */
function reveal(plan: Plan): void {
  const s = useStore.getState()
  if (plan.chasers.length > 0 && plan.looks.length === 0) {
    s.setView('chasers')
    s.selectChaser(plan.chasers[0].id)
  } else if (plan.looks.length > 0) {
    s.setView('looks')
    s.selectLook(plan.looks[0].id)
  } else if (plan.effects.length > 0) {
    s.setView('effects')
    s.set({ effectId: plan.effects[0].id })
  } else s.setView('stage')
}

/**
 * The way to an AI assistant without an account in the program: copy a text that explains HeavyLight
 * and the open show, give it to any assistant, and paste what it answers. A request in the answer is
 * checked while it is pasted and creates its groups, effects, scenes and flows in one undo step.
 */
export function AssistantDialog({ onClose }: { onClose: () => void }) {
  const show = useStore((s) => s.show)
  const [wish, setWish] = useState(kept.wish)
  const [answer, setAnswer] = useState(kept.answer)
  const [copied, setCopied] = useState<'description' | 'problems' | null>(null)
  const checked = useMemo(() => (answer.trim() ? checkRequest(show, answer) : null), [show, answer])

  const copy = (what: 'description' | 'problems', text: string) =>
    void window.heavy.copyText(text).then(
      () => setCopied(what),
      (err: Error) => useStore.setState({ notice: { kind: 'error', text: `Could not copy: ${err.message}` } })
    )
  const problems = !checked ? [] : checked.ok ? checked.plan.warnings : checked.errors
  const copyProblems = () =>
    copy('problems', `HeavyLight ${checked?.ok ? 'accepted the request, but noted' : 'could not use the request'}:\n\n${problems.map((p) => `- ${p}`).join('\n')}\n\nPlease answer with a corrected, complete request.`)

  const apply = () => {
    if (!checked?.ok) return
    const { plan } = checked
    useStore.getState().editNow((s) => applyPlan(s, plan))
    reveal(plan)
    const n = plan.changes.length
    useStore.setState({ notice: { kind: 'info', text: `${n === 1 ? 'One entry was' : `${n} entries were`} put into the show. Undo takes ${n === 1 ? 'it' : 'them all'} back in one step.` } })
    kept.answer = ''
    onClose()
  }

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog assistant-dialog" role="dialog" aria-label="Build with an AI assistant" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <header>
          <h2>Build with an AI assistant</h2>
          <button className="icon" onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </header>
        <p className="summary">
          HeavyLight has no AI built in and needs no account. It writes down how it works and what is in this show. Give that text to the assistant you like and bring back what it answers: instructions to follow,
          or a request that builds the scenes, effects and flows for you.
        </p>

        <section className="assistant-step">
          <h3>
            <span className="step-number">1</span> Describe it to the assistant
          </h3>
          <textarea
            className="input"
            autoFocus
            rows={3}
            value={wish}
            placeholder="What should it build? For example: a white dot that runs up every beam on each beat, over a dim blue floor. You can also leave this empty and say it in the chat."
            aria-label="What the assistant should build"
            onChange={(e) => {
              setWish((kept.wish = e.target.value))
              setCopied(null)
            }}
          />
          <div className="assistant-row">
            <button className="button primary" onClick={() => copy('description', assistantContext(show, wish))}>
              <ClipboardCopy size={14} /> Copy the description
            </button>
            <span className="muted">{copied === 'description' ? 'Copied. Paste it into a new chat with the assistant.' : 'Covers how HeavyLight works, this show and your wish. No network addresses.'}</span>
          </div>
        </section>

        <section className="assistant-step">
          <h3>
            <span className="step-number">2</span> Bring back the answer
          </h3>
          <textarea
            className="input code"
            rows={6}
            value={answer}
            spellCheck={false}
            placeholder="Paste the whole answer here. HeavyLight finds the request in it."
            aria-label="The answer of the assistant"
            onChange={(e) => {
              setAnswer((kept.answer = e.target.value))
              setCopied(null)
            }}
          />
          {checked && (
            <div className={`assistant-result${checked.ok ? '' : ' failed'}`} role="status">
              {checked.ok ? (
                <>
                  <p className="result-title">
                    <Check size={14} /> This request can be applied. It does this:
                  </p>
                  <ul>
                    {checked.plan.changes.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="result-title">
                  <TriangleAlert size={14} /> This cannot be applied yet:
                </p>
              )}
              {problems.length > 0 && (
                <>
                  {checked.ok && (
                    <p className="result-title note">
                      <TriangleAlert size={14} /> Some of it was put right or left out:
                    </p>
                  )}
                  <ul className="problems">
                    {problems.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                  <div className="assistant-row">
                    <button className="button small ghost" onClick={copyProblems}>
                      <ClipboardCopy size={13} /> Copy for the assistant
                    </button>
                    <span className="muted">{copied === 'problems' ? 'Copied. Paste it into the chat to get a corrected request.' : 'The assistant can correct its request from this.'}</span>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        <footer>
          <button className="button ghost" onClick={onClose}>
            Close
          </button>
          <button className="button primary" disabled={!checked?.ok} title="Puts everything into the show at once. Undo takes it back." onClick={apply}>
            {checked?.ok ? `Apply ${checked.plan.changes.length === 1 ? '1 entry' : `${checked.plan.changes.length} entries`}` : 'Apply'}
          </button>
        </footer>
      </div>
    </div>
  )
}
