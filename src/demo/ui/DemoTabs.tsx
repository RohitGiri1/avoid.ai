import { Link, useLocation } from 'react-router'
import { demoCopy } from '@/data/demo'
import { phases, STATUS_LABELS, type PhaseStatus } from '@/data/ladder'

function TabStatusBadge({ status }: { status: PhaseStatus }) {
  if (status === 'building') {
    return (
      <span className="mono-label inline-flex items-center gap-1.5 rounded-full bg-ink px-2 py-0.5 text-[0.625rem] text-paper">
        <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-paper" />
        {STATUS_LABELS[status]}
      </span>
    )
  }

  return (
    <span className="mono-label inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2 py-0.5 text-[0.625rem] text-ink">
      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-caution" />
      {STATUS_LABELS[status]}
    </span>
  )
}

export function DemoTabs() {
  const { pathname } = useLocation()
  const underwritePhase = phases.find((p) => p.id === 'underwrite') ?? phases[0]
  const complyPhase = phases.find((p) => p.id === 'comply') ?? phases[1]

  const tabs = [
    {
      href: '/demo/underwriting',
      label: demoCopy.tabLabels.underwriting,
      status: underwritePhase.status,
      active: pathname === '/demo/underwriting',
    },
    {
      href: '/demo/compliance',
      label: demoCopy.tabLabels.compliance,
      status: complyPhase.status,
      active: pathname === '/demo/compliance',
    },
  ]

  return (
    <nav aria-label="Demo scenarios" className="flex flex-wrap items-center gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          to={tab.href}
          aria-current={tab.active ? 'page' : undefined}
          className={`inline-flex min-h-10 items-center gap-2.5 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
            tab.active
              ? 'border-ink bg-paper text-ink shadow-xs'
              : 'border-line bg-paper text-ink/75 hover:border-ink/60 hover:text-ink'
          }`}
        >
          <span>{tab.label}</span>
          <TabStatusBadge status={tab.status} />
        </Link>
      ))}
    </nav>
  )
}
