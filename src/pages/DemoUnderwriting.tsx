import { DemoShell } from '@/demo/ui/DemoShell'
import { underwritingScenario } from '@/demo/underwriting/scenario'
import { UnderwritingResult } from '@/demo/underwriting/UnderwritingResult'

export default function DemoUnderwriting() {
  return (
    <DemoShell
      scenarioId="underwriting"
      scenarioDef={underwritingScenario}
      renderResult={({ status, state, input, stepStatuses, rerunLive, appendLog }) => (
        <UnderwritingResult
          status={status}
          state={state}
          input={input}
          stepStatuses={stepStatuses}
          rerunLive={rerunLive}
          appendLog={appendLog}
        />
      )}
    />
  )
}
