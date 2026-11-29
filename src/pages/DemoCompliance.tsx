import { ComplianceResult } from '@/demo/compliance/ComplianceResult'
import { complianceScenario } from '@/demo/compliance/scenario'
import { DemoShell } from '@/demo/ui/DemoShell'

export default function DemoCompliance() {
  return (
    <DemoShell
      scenarioId="compliance"
      scenarioDef={complianceScenario}
      renderResult={({ status, state, input, stepStatuses, rerunLive, appendLog }) => (
        <ComplianceResult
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
