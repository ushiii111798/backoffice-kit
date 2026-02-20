import { useTranslations } from 'next-intl'

export default function DashboardPage() {
  const t = useTranslations('navigation')

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6">
      <h1 className="text-2xl font-semibold text-gray-900">{t('dashboard')}</h1>
    </div>
  )
}
