'use client'

import { useState, useEffect, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  FiHome,
  FiPlus,
  FiSend,
  FiMenu,
  FiX,
  FiChevronRight,
  FiChevronDown,
  FiChevronUp,
  FiMessageCircle,
  FiMail,
  FiStar,
  FiTarget,
  FiUsers,
  FiDollarSign,
  FiBarChart2,
  FiClipboard,
  FiTrash2,
  FiEye,
  FiEdit3,
  FiThumbsUp,
  FiThumbsDown,
  FiActivity,
  FiCheck,
  FiAlertCircle,
  FiLoader,
  FiArrowLeft,
  FiTrendingUp,
  FiPackage,
  FiClock,
  FiMinimize2,
  FiMaximize2,
} from 'react-icons/fi'

// ─── Agent IDs ───────────────────────────────────────────────────────────────
const CAMPAIGN_ASSISTANT_ID = '69945d7abb550b954ad54b23'
const NOTIFICATION_COMPOSER_ID = '69945d8ea75c88db15e61209'
const FUNDING_ADVISOR_ID = '69945d7b5fb97931995d60bf'
const FEEDBACK_ANALYZER_ID = '69945d7bbb550b954ad54b25'

// ─── Agent Info ──────────────────────────────────────────────────────────────
const AGENTS = [
  { id: CAMPAIGN_ASSISTANT_ID, name: 'Campaign Assistant', purpose: 'Structures campaign details and briefs' },
  { id: NOTIFICATION_COMPOSER_ID, name: 'Notification Composer', purpose: 'Drafts and sends tester emails via Gmail' },
  { id: FUNDING_ADVISOR_ID, name: 'Funding Advisor', purpose: 'Answers questions about tiers and funding' },
  { id: FEEDBACK_ANALYZER_ID, name: 'Feedback Analyzer', purpose: 'Analyzes tester feedback for insights' },
]

// ─── Types ───────────────────────────────────────────────────────────────────
interface FundingTier {
  tier_name: string
  amount: string
  perks: string
}

interface Campaign {
  id: string
  campaign_name: string
  category: string
  product_description: string
  testing_goals: string
  funding_tiers: FundingTier[]
  campaign_summary: string
  estimated_timeline: string
  status: 'active' | 'draft' | 'completed'
  fundedAmount: number
  goalAmount: number
  testerEmails: string[]
  feedbacks: FeedbackItem[]
  createdAt: string
}

interface NotificationResult {
  email_subject: string
  email_body_preview: string
  total_recipients: string
  emails_sent: string
  failures: string
  status: string
}

interface FeedbackItem {
  id: string
  rating: number
  review: string
  pros: string
  cons: string
  submittedAt: string
}

interface FeedbackAnalysis {
  overall_sentiment: string
  sentiment_score: string
  average_rating: string
  total_reviews_analyzed: string
  key_themes: { theme: string; mentions: string; sentiment: string }[]
  top_positives: string[]
  top_negatives: string[]
  executive_summary: string
  recommendations: string[]
}

interface ChatMessage {
  role: 'user' | 'agent'
  content: string
  recommended_tier?: string
  additional_info?: string
}

type Screen = 'dashboard' | 'create' | 'manage' | 'tester' | 'feedback'

// ─── Helpers ─────────────────────────────────────────────────────────────────
function parseAgentResult(result: any): any {
  let parsed = result?.response?.result
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed)
    } catch {
      return { text: parsed }
    }
  }
  return parsed ?? {}
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 11)
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ─── Sample Data ─────────────────────────────────────────────────────────────
const SAMPLE_CAMPAIGNS: Campaign[] = [
  {
    id: 'smp1',
    campaign_name: 'EcoBottle Pro',
    category: 'Sustainability',
    product_description: 'A self-filtering water bottle made from 100% recycled ocean plastic. Features built-in UV purification and temperature tracking via Bluetooth.',
    testing_goals: 'Validate filtration effectiveness, durability under daily use, and Bluetooth connectivity reliability across devices.',
    funding_tiers: [
      { tier_name: 'Supporter', amount: '$25', perks: 'Early access to beta product, digital thank you card' },
      { tier_name: 'Tester', amount: '$50', perks: 'Free EcoBottle Pro unit, exclusive tester community access' },
      { tier_name: 'Champion', amount: '$150', perks: 'Two EcoBottle Pro units, lifetime warranty, name on product page' },
    ],
    campaign_summary: 'EcoBottle Pro combines sustainability with smart hydration technology. We need real-world testers to validate our filtration system and smart features before mass production.',
    estimated_timeline: '8 weeks testing phase, 4 weeks analysis',
    status: 'active',
    fundedAmount: 3250,
    goalAmount: 5000,
    testerEmails: ['alice@test.com', 'bob@test.com', 'carol@test.com'],
    feedbacks: [
      { id: 'f1', rating: 4, review: 'Great build quality. Filtration works well for tap water. Bluetooth pairing was smooth on iPhone but took a few tries on Android.', pros: 'Durable, effective filter', cons: 'Android connectivity issues', submittedAt: '2025-02-10' },
      { id: 'f2', rating: 5, review: 'Love the concept. Temperature tracking is surprisingly accurate. The recycled material feels premium.', pros: 'Premium feel, accurate temp sensor', cons: 'Slightly heavy', submittedAt: '2025-02-12' },
      { id: 'f3', rating: 3, review: 'Filter needs replacing sooner than expected. About 2 weeks of heavy use. UV light indicator is hard to see in sunlight.', pros: 'UV purification is a great idea', cons: 'Short filter life, dim indicator', submittedAt: '2025-02-14' },
    ],
    createdAt: '2025-01-15',
  },
  {
    id: 'smp2',
    campaign_name: 'FocusLens Glasses',
    category: 'Wearable Tech',
    product_description: 'Blue-light filtering glasses with built-in focus timer. Gentle vibration reminds users to take breaks using the 20-20-20 rule.',
    testing_goals: 'Test comfort during 8-hour work sessions, vibration motor reliability, and perceived reduction in eye strain.',
    funding_tiers: [
      { tier_name: 'Backer', amount: '$30', perks: 'Early bird discount on retail launch' },
      { tier_name: 'Beta Tester', amount: '$75', perks: 'Free FocusLens unit plus carrying case' },
    ],
    campaign_summary: 'FocusLens helps knowledge workers protect their eyes with smart break reminders built into stylish blue-light glasses.',
    estimated_timeline: '6 weeks',
    status: 'draft',
    fundedAmount: 900,
    goalAmount: 3000,
    testerEmails: ['dave@test.com'],
    feedbacks: [],
    createdAt: '2025-02-01',
  },
]

// ─── Glass Card Component ────────────────────────────────────────────────────
function GlassCard({ children, className = '', onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div
      className={`backdrop-blur-[16px] bg-white/75 border border-white/[0.18] rounded-[0.875rem] shadow-md ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  )
}

// ─── Star Rating Input ───────────────────────────────────────────────────────
function StarRating({ value, onChange, readonly = false }: { value: number; onChange?: (v: number) => void; readonly?: boolean }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readonly}
          onClick={() => onChange?.(star)}
          className={`transition-colors ${readonly ? 'cursor-default' : 'cursor-pointer hover:text-amber-400'}`}
        >
          <FiStar
            className={`h-5 w-5 ${star <= value ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`}
            style={star <= value ? { fill: '#fbbf24' } : {}}
          />
        </button>
      ))}
    </div>
  )
}

// ─── Sidebar Navigation ─────────────────────────────────────────────────────
function Sidebar({
  currentScreen,
  onNavigate,
  isOpen,
  onClose,
}: {
  currentScreen: Screen
  onNavigate: (s: Screen) => void
  isOpen: boolean
  onClose: () => void
}) {
  const navItems: { screen: Screen; label: string; icon: React.ReactNode }[] = [
    { screen: 'dashboard', label: 'Dashboard', icon: <FiHome className="h-5 w-5" /> },
    { screen: 'create', label: 'Create Campaign', icon: <FiPlus className="h-5 w-5" /> },
    { screen: 'feedback', label: 'Feedback', icon: <FiBarChart2 className="h-5 w-5" /> },
  ]

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 bg-black/30 z-40 lg:hidden" onClick={onClose} />
      )}
      <aside
        className={`fixed top-0 left-0 h-full w-64 z-50 transform transition-transform duration-300 lg:translate-x-0 lg:static lg:z-auto ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="h-full backdrop-blur-[20px] bg-white/80 border-r border-white/[0.18] flex flex-col">
          <div className="p-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
                <FiPackage className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="font-bold text-gray-900 text-base leading-tight">CrowdFund</h1>
                <p className="text-[10px] text-gray-500 tracking-wide uppercase">Test Platform</p>
              </div>
            </div>
            <button className="lg:hidden" onClick={onClose}>
              <FiX className="h-5 w-5 text-gray-500" />
            </button>
          </div>
          <Separator />
          <nav className="flex-1 p-4 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.screen}
                onClick={() => { onNavigate(item.screen); onClose() }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${currentScreen === item.screen ? 'bg-emerald-50 text-emerald-700 shadow-sm' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
          <Separator />
          <div className="p-4">
            <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-2">Agents</p>
            <div className="space-y-2">
              {AGENTS.map((agent) => (
                <div key={agent.id} className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-emerald-400 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-gray-700 truncate">{agent.name}</p>
                    <p className="text-[10px] text-gray-400 truncate">{agent.purpose}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}

// ─── Dashboard Screen ────────────────────────────────────────────────────────
function DashboardScreen({
  campaigns,
  onNavigate,
  onSelectCampaign,
}: {
  campaigns: Campaign[]
  onNavigate: (s: Screen) => void
  onSelectCampaign: (c: Campaign, mode: 'manage' | 'tester') => void
}) {
  const totalFunds = campaigns.reduce((s, c) => s + c.fundedAmount, 0)
  const totalTesters = campaigns.reduce((s, c) => s + c.testerEmails.length, 0)
  const totalFeedback = campaigns.reduce((s, c) => s + c.feedbacks.length, 0)
  const avgRating = totalFeedback > 0
    ? (campaigns.reduce((s, c) => s + c.feedbacks.reduce((r, f) => r + f.rating, 0), 0) / totalFeedback).toFixed(1)
    : '0.0'

  const stats = [
    { label: 'Total Campaigns', value: campaigns.length.toString(), icon: <FiTarget className="h-5 w-5" />, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Funds Raised', value: `$${totalFunds.toLocaleString()}`, icon: <FiDollarSign className="h-5 w-5" />, color: 'text-teal-600 bg-teal-50' },
    { label: 'Active Testers', value: totalTesters.toString(), icon: <FiUsers className="h-5 w-5" />, color: 'text-blue-600 bg-blue-50' },
    { label: 'Avg Feedback Score', value: avgRating, icon: <FiStar className="h-5 w-5" />, color: 'text-amber-600 bg-amber-50' },
  ]

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
          <p className="text-sm text-gray-500 mt-1">Overview of your crowdfund testing campaigns</p>
        </div>
        <Button
          onClick={() => onNavigate('create')}
          className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg shadow-emerald-500/20"
        >
          <FiPlus className="mr-2 h-4 w-4" /> New Campaign
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <GlassCard key={stat.label} className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">{stat.label}</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
              </div>
              <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${stat.color}`}>
                {stat.icon}
              </div>
            </div>
          </GlassCard>
        ))}
      </div>

      {campaigns.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <FiTarget className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No campaigns yet</h3>
          <p className="text-sm text-gray-500 mb-6">Create your first product testing campaign to get started.</p>
          <Button
            onClick={() => onNavigate('create')}
            className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white"
          >
            <FiPlus className="mr-2 h-4 w-4" /> Create Campaign
          </Button>
        </GlassCard>
      ) : (
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Your Campaigns</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {campaigns.map((campaign) => {
              const progress = campaign.goalAmount > 0 ? Math.min(100, Math.round((campaign.fundedAmount / campaign.goalAmount) * 100)) : 0
              return (
                <GlassCard key={campaign.id} className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer">
                  <div className="h-32 bg-gradient-to-br from-emerald-400/20 via-teal-400/20 to-cyan-400/20 flex items-center justify-center">
                    <FiPackage className="h-10 w-10 text-emerald-500/40" />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant={campaign.status === 'active' ? 'default' : campaign.status === 'completed' ? 'secondary' : 'outline'} className={campaign.status === 'active' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : ''}>
                        {campaign.status}
                      </Badge>
                      <Badge variant="outline" className="text-xs">{campaign.category}</Badge>
                    </div>
                    <h4 className="font-semibold text-gray-900 mb-1">{campaign.campaign_name}</h4>
                    <p className="text-xs text-gray-500 line-clamp-2 mb-3">{campaign.product_description}</p>
                    <div className="mb-2">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-gray-500">${campaign.fundedAmount.toLocaleString()} raised</span>
                        <span className="font-medium text-emerald-600">{progress}%</span>
                      </div>
                      <Progress value={progress} className="h-2" />
                    </div>
                    <div className="flex items-center gap-3 text-xs text-gray-400 mt-3">
                      <span className="flex items-center gap-1"><FiUsers className="h-3 w-3" />{campaign.testerEmails.length} testers</span>
                      <span className="flex items-center gap-1"><FiMessageCircle className="h-3 w-3" />{campaign.feedbacks.length} reviews</span>
                    </div>
                    <div className="flex gap-2 mt-4">
                      <Button size="sm" variant="outline" onClick={() => onSelectCampaign(campaign, 'manage')} className="flex-1 text-xs">
                        <FiEdit3 className="mr-1 h-3 w-3" /> Manage
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => onSelectCampaign(campaign, 'tester')} className="flex-1 text-xs">
                        <FiEye className="mr-1 h-3 w-3" /> Tester View
                      </Button>
                    </div>
                  </div>
                </GlassCard>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Create Campaign Screen ─────────────────────────────────────────────────
function CreateCampaignScreen({
  onCampaignCreated,
  activeAgentId,
  setActiveAgentId,
  sessionId,
  setSessionId,
  agentEvents,
}: {
  onCampaignCreated: (c: Campaign) => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  sessionId: string | null
  setSessionId: (id: string | null) => void
  agentEvents: ReturnType<typeof useLyzrAgentEvents>
}) {
  const [form, setForm] = useState({
    productName: '',
    category: 'Technology',
    description: '',
    testingGoals: '',
    testerEmails: '',
  })
  const [tiers, setTiers] = useState<{ tier_name: string; amount: string; perks: string }[]>([
    { tier_name: '', amount: '', perks: '' },
  ])
  const [loading, setLoading] = useState(false)
  const [agentResult, setAgentResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const addTier = () => setTiers((prev) => [...prev, { tier_name: '', amount: '', perks: '' }])
  const removeTier = (idx: number) => setTiers((prev) => prev.filter((_, i) => i !== idx))
  const updateTier = (idx: number, field: string, value: string) =>
    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, [field]: value } : t)))

  const categories = ['Technology', 'Sustainability', 'Health & Wellness', 'Wearable Tech', 'Food & Beverage', 'Home & Living', 'Education', 'Other']

  const handleCreate = async () => {
    if (!form.productName || !form.description || !form.testingGoals) {
      setError('Please fill in product name, description, and testing goals.')
      return
    }
    setLoading(true)
    setError(null)
    setSuccess(null)
    setAgentResult(null)
    setActiveAgentId(CAMPAIGN_ASSISTANT_ID)
    agentEvents.setProcessing(true)

    const message = `Create a campaign brief for the following product:
Product Name: ${form.productName}
Category: ${form.category}
Description: ${form.description}
Testing Goals: ${form.testingGoals}
Funding Tiers: ${JSON.stringify(tiers.filter((t) => t.tier_name))}
`
    const result = await callAIAgent(message, CAMPAIGN_ASSISTANT_ID)
    agentEvents.setProcessing(false)

    if (result.success) {
      if (result.session_id) setSessionId(result.session_id)
      const parsed = parseAgentResult(result)
      setAgentResult(parsed)

      const emailList = form.testerEmails
        .split(/[,;\n]/)
        .map((e) => e.trim())
        .filter((e) => e.length > 0)

      const agentTiers = Array.isArray(parsed?.funding_tiers) ? parsed.funding_tiers : tiers.filter((t) => t.tier_name)

      const newCampaign: Campaign = {
        id: generateId(),
        campaign_name: parsed?.campaign_name ?? form.productName,
        category: parsed?.category ?? form.category,
        product_description: parsed?.product_description ?? form.description,
        testing_goals: parsed?.testing_goals ?? form.testingGoals,
        funding_tiers: agentTiers,
        campaign_summary: parsed?.campaign_summary ?? '',
        estimated_timeline: parsed?.estimated_timeline ?? '',
        status: 'active',
        fundedAmount: 0,
        goalAmount: agentTiers.reduce((s: number, t: FundingTier) => {
          const num = parseInt(String(t.amount).replace(/[^0-9]/g, ''), 10)
          return s + (isNaN(num) ? 0 : num * 10)
        }, 0) || 5000,
        testerEmails: emailList,
        feedbacks: [],
        createdAt: new Date().toISOString().split('T')[0],
      }
      onCampaignCreated(newCampaign)
      setSuccess('Campaign created successfully!')
    } else {
      setError(result.error ?? 'Failed to create campaign. Please try again.')
    }
    setLoading(false)
    setActiveAgentId(null)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Create Campaign</h2>
        <p className="text-sm text-gray-500 mt-1">Fill in your product details and let the Campaign Assistant structure your brief.</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          <FiAlertCircle className="h-4 w-4 flex-shrink-0" /> {error}
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          <FiCheck className="h-4 w-4 flex-shrink-0" /> {success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard className="p-6 space-y-5">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2"><FiClipboard className="h-4 w-4 text-emerald-600" /> Product Details</h3>
          <div>
            <Label htmlFor="productName" className="text-sm font-medium text-gray-700">Product Name *</Label>
            <Input
              id="productName"
              placeholder="e.g., EcoBottle Pro"
              value={form.productName}
              onChange={(e) => setForm((prev) => ({ ...prev, productName: e.target.value }))}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="category" className="text-sm font-medium text-gray-700">Category</Label>
            <select
              id="category"
              value={form.category}
              onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
              className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="description" className="text-sm font-medium text-gray-700">Product Description *</Label>
            <Textarea
              id="description"
              placeholder="Describe your product in detail..."
              rows={4}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="testingGoals" className="text-sm font-medium text-gray-700">Testing Goals *</Label>
            <Textarea
              id="testingGoals"
              placeholder="What do you want testers to validate?"
              rows={3}
              value={form.testingGoals}
              onChange={(e) => setForm((prev) => ({ ...prev, testingGoals: e.target.value }))}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="testerEmails" className="text-sm font-medium text-gray-700">Tester Email List</Label>
            <Textarea
              id="testerEmails"
              placeholder="Enter emails separated by commas or new lines..."
              rows={3}
              value={form.testerEmails}
              onChange={(e) => setForm((prev) => ({ ...prev, testerEmails: e.target.value }))}
              className="mt-1"
            />
            <p className="text-xs text-gray-400 mt-1">Separate emails with commas, semicolons, or new lines.</p>
          </div>
        </GlassCard>

        <div className="space-y-6">
          <GlassCard className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2"><FiDollarSign className="h-4 w-4 text-emerald-600" /> Funding Tiers</h3>
              <Button size="sm" variant="outline" onClick={addTier} className="text-xs">
                <FiPlus className="mr-1 h-3 w-3" /> Add Tier
              </Button>
            </div>
            <div className="space-y-3">
              {tiers.map((tier, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-gray-50/80 border border-gray-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-gray-500">Tier {idx + 1}</span>
                    {tiers.length > 1 && (
                      <button onClick={() => removeTier(idx)} className="text-red-400 hover:text-red-600 transition-colors">
                        <FiTrash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <Input
                    placeholder="Tier name (e.g., Supporter)"
                    value={tier.tier_name}
                    onChange={(e) => updateTier(idx, 'tier_name', e.target.value)}
                    className="text-sm"
                  />
                  <Input
                    placeholder="Amount (e.g., $25)"
                    value={tier.amount}
                    onChange={(e) => updateTier(idx, 'amount', e.target.value)}
                    className="text-sm"
                  />
                  <Input
                    placeholder="Perks description"
                    value={tier.perks}
                    onChange={(e) => updateTier(idx, 'perks', e.target.value)}
                    className="text-sm"
                  />
                </div>
              ))}
            </div>
          </GlassCard>

          <Button
            onClick={handleCreate}
            disabled={loading || !form.productName || !form.description || !form.testingGoals}
            className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg shadow-emerald-500/20 h-12 text-base"
          >
            {loading ? (
              <><FiLoader className="mr-2 h-5 w-5 animate-spin" /> Creating Campaign...</>
            ) : (
              <><FiPlus className="mr-2 h-5 w-5" /> Create Campaign</>
            )}
          </Button>
        </div>
      </div>

      {loading && (
        <GlassCard className="p-6 space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-20 w-full" />
        </GlassCard>
      )}

      {agentResult && !loading && (
        <GlassCard className="p-6 space-y-5">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <FiCheck className="h-5 w-5 text-emerald-500" /> Campaign Brief Generated
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Campaign Name</p>
              <p className="font-semibold text-gray-900">{agentResult?.campaign_name ?? 'N/A'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Category</p>
              <p className="font-medium text-gray-700">{agentResult?.category ?? 'N/A'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Timeline</p>
              <p className="font-medium text-gray-700">{agentResult?.estimated_timeline ?? 'N/A'}</p>
            </div>
          </div>
          {agentResult?.product_description && (
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Product Description</p>
              <div className="text-sm text-gray-700">{renderMarkdown(agentResult.product_description)}</div>
            </div>
          )}
          {agentResult?.testing_goals && (
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Testing Goals</p>
              <div className="text-sm text-gray-700">{renderMarkdown(agentResult.testing_goals)}</div>
            </div>
          )}
          {agentResult?.campaign_summary && (
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Campaign Summary</p>
              <div className="text-sm text-gray-700">{renderMarkdown(agentResult.campaign_summary)}</div>
            </div>
          )}
          {Array.isArray(agentResult?.funding_tiers) && agentResult.funding_tiers.length > 0 && (
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Funding Tiers</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {agentResult.funding_tiers.map((tier: FundingTier, i: number) => (
                  <div key={i} className="p-4 rounded-lg bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100">
                    <p className="font-semibold text-emerald-800">{tier?.tier_name ?? 'Unnamed'}</p>
                    <p className="text-lg font-bold text-emerald-600 mt-1">{tier?.amount ?? 'N/A'}</p>
                    <p className="text-xs text-gray-600 mt-2">{tier?.perks ?? ''}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassCard>
      )}
    </div>
  )
}

// ─── Campaign Manage Screen ──────────────────────────────────────────────────
function ManageCampaignScreen({
  campaign,
  onBack,
  onUpdateCampaign,
  activeAgentId,
  setActiveAgentId,
  sessionId,
  setSessionId,
  agentEvents,
}: {
  campaign: Campaign
  onBack: () => void
  onUpdateCampaign: (c: Campaign) => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  sessionId: string | null
  setSessionId: (id: string | null) => void
  agentEvents: ReturnType<typeof useLyzrAgentEvents>
}) {
  const [notifLoading, setNotifLoading] = useState(false)
  const [notifResult, setNotifResult] = useState<NotificationResult | null>(null)
  const [notifError, setNotifError] = useState<string | null>(null)
  const [notifForm, setNotifForm] = useState({
    recipientEmails: campaign.testerEmails.join(', '),
    customMessage: '',
  })

  const progress = campaign.goalAmount > 0 ? Math.min(100, Math.round((campaign.fundedAmount / campaign.goalAmount) * 100)) : 0

  const handleNotify = async () => {
    const emails = notifForm.recipientEmails
      .split(/[,;\n]/)
      .map((e) => e.trim())
      .filter((e) => e.length > 0)

    if (emails.length === 0) {
      setNotifError('Please provide at least one recipient email.')
      return
    }
    setNotifLoading(true)
    setNotifError(null)
    setNotifResult(null)
    setActiveAgentId(NOTIFICATION_COMPOSER_ID)
    agentEvents.setProcessing(true)

    const message = `Send notification emails about the following campaign:
Campaign Name: ${campaign.campaign_name}
Description: ${campaign.product_description}
Testing Goals: ${campaign.testing_goals}
Funding Tiers: ${JSON.stringify(campaign.funding_tiers)}
Recipient Emails: ${emails.join(', ')}
${notifForm.customMessage ? `Custom Message: ${notifForm.customMessage}` : ''}
Send the emails to: ${emails.join(', ')}
recipient_email: ${emails.join(', ')}
subject: You're invited to test ${campaign.campaign_name}!
body: ${campaign.campaign_summary || campaign.product_description} ${notifForm.customMessage ? '\n\n' + notifForm.customMessage : ''}
`
    const result = await callAIAgent(message, NOTIFICATION_COMPOSER_ID)
    agentEvents.setProcessing(false)

    if (result.success) {
      if (result.session_id) setSessionId(result.session_id)
      const parsed = parseAgentResult(result)
      setNotifResult({
        email_subject: parsed?.email_subject ?? 'N/A',
        email_body_preview: parsed?.email_body_preview ?? '',
        total_recipients: parsed?.total_recipients ?? String(emails.length),
        emails_sent: parsed?.emails_sent ?? '0',
        failures: parsed?.failures ?? '0',
        status: parsed?.status ?? 'Unknown',
      })
    } else {
      setNotifError(result.error ?? 'Failed to send notifications.')
    }
    setNotifLoading(false)
    setActiveAgentId(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={onBack}>
          <FiArrowLeft className="mr-1 h-4 w-4" /> Back
        </Button>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{campaign.campaign_name}</h2>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant={campaign.status === 'active' ? 'default' : 'outline'} className={campaign.status === 'active' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : ''}>
              {campaign.status}
            </Badge>
            <span className="text-sm text-gray-500">{campaign.category}</span>
          </div>
        </div>
      </div>

      <GlassCard className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <p className="text-xs text-gray-500">Funded</p>
            <p className="text-xl font-bold text-emerald-600">${campaign.fundedAmount.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Goal</p>
            <p className="text-xl font-bold text-gray-700">${campaign.goalAmount.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Testers</p>
            <p className="text-xl font-bold text-gray-700">{campaign.testerEmails.length}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Reviews</p>
            <p className="text-xl font-bold text-gray-700">{campaign.feedbacks.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Progress value={progress} className="flex-1 h-3" />
          <span className="text-sm font-semibold text-emerald-600">{progress}%</span>
        </div>
      </GlassCard>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="bg-white/60 backdrop-blur-sm">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="testers">Testers</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <GlassCard className="p-6 space-y-4">
            {campaign.campaign_summary && (
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Campaign Summary</p>
                <div className="text-sm text-gray-700">{renderMarkdown(campaign.campaign_summary)}</div>
              </div>
            )}
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Product Description</p>
              <div className="text-sm text-gray-700">{renderMarkdown(campaign.product_description)}</div>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Testing Goals</p>
              <div className="text-sm text-gray-700">{renderMarkdown(campaign.testing_goals)}</div>
            </div>
            {campaign.estimated_timeline && (
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Estimated Timeline</p>
                <p className="text-sm text-gray-700 flex items-center gap-1"><FiClock className="h-4 w-4 text-emerald-500" /> {campaign.estimated_timeline}</p>
              </div>
            )}
          </GlassCard>
          {Array.isArray(campaign.funding_tiers) && campaign.funding_tiers.length > 0 && (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-3">Funding Tiers</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {campaign.funding_tiers.map((tier, i) => (
                  <GlassCard key={i} className="p-4">
                    <p className="font-semibold text-gray-900">{tier?.tier_name ?? 'Unnamed'}</p>
                    <p className="text-lg font-bold text-emerald-600 mt-1">{tier?.amount ?? 'N/A'}</p>
                    <p className="text-xs text-gray-500 mt-2">{tier?.perks ?? ''}</p>
                  </GlassCard>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="testers" className="mt-4">
          <GlassCard className="p-6">
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <FiUsers className="h-4 w-4 text-emerald-600" /> Testers ({campaign.testerEmails.length})
            </h4>
            {campaign.testerEmails.length === 0 ? (
              <p className="text-sm text-gray-500">No testers added yet. Add emails when creating the campaign.</p>
            ) : (
              <div className="space-y-2">
                {campaign.testerEmails.map((email, i) => (
                  <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-gray-50">
                    <div className="h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center">
                      <FiMail className="h-4 w-4 text-emerald-600" />
                    </div>
                    <span className="text-sm text-gray-700">{email}</span>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </TabsContent>

        <TabsContent value="notifications" className="mt-4 space-y-4">
          <GlassCard className="p-6 space-y-4">
            <h4 className="font-semibold text-gray-900 flex items-center gap-2">
              <FiMail className="h-4 w-4 text-emerald-600" /> Notify Testers
            </h4>
            <div>
              <Label className="text-sm font-medium text-gray-700">Recipient Emails *</Label>
              <Textarea
                placeholder="Enter emails separated by commas..."
                rows={3}
                value={notifForm.recipientEmails}
                onChange={(e) => setNotifForm((prev) => ({ ...prev, recipientEmails: e.target.value }))}
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-700">Custom Message (optional)</Label>
              <Textarea
                placeholder="Add a personal note to the notification..."
                rows={3}
                value={notifForm.customMessage}
                onChange={(e) => setNotifForm((prev) => ({ ...prev, customMessage: e.target.value }))}
                className="mt-1"
              />
            </div>
            <Button
              onClick={handleNotify}
              disabled={notifLoading || !notifForm.recipientEmails.trim()}
              className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white"
            >
              {notifLoading ? (
                <><FiLoader className="mr-2 h-4 w-4 animate-spin" /> Sending Notifications...</>
              ) : (
                <><FiSend className="mr-2 h-4 w-4" /> Send Notifications</>
              )}
            </Button>
          </GlassCard>

          {notifError && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              <FiAlertCircle className="h-4 w-4 flex-shrink-0" /> {notifError}
            </div>
          )}

          {notifLoading && (
            <GlassCard className="p-6 space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </GlassCard>
          )}

          {notifResult && !notifLoading && (
            <GlassCard className="p-6 space-y-4">
              <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                <FiCheck className="h-5 w-5 text-emerald-500" /> Notification Results
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Status</p>
                  <Badge className="mt-1 bg-emerald-100 text-emerald-700 border-emerald-200">{notifResult.status}</Badge>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Total Recipients</p>
                  <p className="font-semibold text-gray-900">{notifResult.total_recipients}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Emails Sent</p>
                  <p className="font-semibold text-emerald-600">{notifResult.emails_sent}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Failures</p>
                  <p className="font-semibold text-red-600">{notifResult.failures}</p>
                </div>
              </div>
              {notifResult.email_subject && (
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Email Subject</p>
                  <p className="text-sm font-medium text-gray-800">{notifResult.email_subject}</p>
                </div>
              )}
              {notifResult.email_body_preview && (
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Email Body Preview</p>
                  <div className="text-sm text-gray-700 p-3 bg-gray-50 rounded-lg border border-gray-100">{renderMarkdown(notifResult.email_body_preview)}</div>
                </div>
              )}
            </GlassCard>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ─── Tester View Screen ──────────────────────────────────────────────────────
function TesterViewScreen({
  campaign,
  onBack,
  activeAgentId,
  setActiveAgentId,
  sessionId,
  setSessionId,
  agentEvents,
}: {
  campaign: Campaign
  onBack: () => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  sessionId: string | null
  setSessionId: (id: string | null) => void
  agentEvents: ReturnType<typeof useLyzrAgentEvents>
}) {
  const [chatOpen, setChatOpen] = useState(false)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages])

  const handleChatSend = async () => {
    if (!chatInput.trim()) return
    const userMsg = chatInput.trim()
    setChatInput('')
    setChatMessages((prev) => [...prev, { role: 'user', content: userMsg }])
    setChatLoading(true)
    setActiveAgentId(FUNDING_ADVISOR_ID)
    agentEvents.setProcessing(true)

    const contextMessage = `Campaign: ${campaign.campaign_name}
Product: ${campaign.product_description}
Funding Tiers: ${JSON.stringify(campaign.funding_tiers)}

User question: ${userMsg}`

    const result = await callAIAgent(contextMessage, FUNDING_ADVISOR_ID)
    agentEvents.setProcessing(false)

    if (result.success) {
      if (result.session_id) setSessionId(result.session_id)
      const parsed = parseAgentResult(result)
      setChatMessages((prev) => [
        ...prev,
        {
          role: 'agent',
          content: parsed?.message ?? parsed?.text ?? 'I can help you with funding options.',
          recommended_tier: parsed?.recommended_tier ?? '',
          additional_info: parsed?.additional_info ?? '',
        },
      ])
    } else {
      setChatMessages((prev) => [
        ...prev,
        { role: 'agent', content: 'Sorry, I could not process your request. Please try again.' },
      ])
    }
    setChatLoading(false)
    setActiveAgentId(null)
  }

  const progress = campaign.goalAmount > 0 ? Math.min(100, Math.round((campaign.fundedAmount / campaign.goalAmount) * 100)) : 0

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={onBack}>
          <FiArrowLeft className="mr-1 h-4 w-4" /> Back
        </Button>
        <h2 className="text-2xl font-bold text-gray-900">{campaign.campaign_name}</h2>
        <Badge variant="outline">{campaign.category}</Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <GlassCard className="overflow-hidden">
            <div className="h-48 bg-gradient-to-br from-emerald-400/30 via-teal-400/30 to-cyan-400/30 flex items-center justify-center">
              <FiPackage className="h-16 w-16 text-emerald-500/40" />
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">{campaign.status}</Badge>
                <span className="text-sm text-gray-500">{campaign.category}</span>
              </div>
              <h3 className="text-xl font-bold text-gray-900">{campaign.campaign_name}</h3>
              <div className="text-sm text-gray-700">{renderMarkdown(campaign.product_description)}</div>
              <Separator />
              <div>
                <h4 className="font-semibold text-gray-900 text-sm mb-2 flex items-center gap-2"><FiTarget className="h-4 w-4 text-emerald-500" /> Testing Goals</h4>
                <div className="text-sm text-gray-700">{renderMarkdown(campaign.testing_goals)}</div>
              </div>
              {campaign.estimated_timeline && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <FiClock className="h-4 w-4 text-teal-500" />
                  <span>Timeline: {campaign.estimated_timeline}</span>
                </div>
              )}
              {campaign.campaign_summary && (
                <div>
                  <h4 className="font-semibold text-gray-900 text-sm mb-2">Campaign Summary</h4>
                  <div className="text-sm text-gray-700">{renderMarkdown(campaign.campaign_summary)}</div>
                </div>
              )}
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <FiTrendingUp className="h-4 w-4 text-emerald-500" /> Funding Progress
            </h4>
            <div className="flex items-center gap-3 mb-2">
              <Progress value={progress} className="flex-1 h-3" />
              <span className="text-sm font-semibold text-emerald-600">{progress}%</span>
            </div>
            <p className="text-sm text-gray-500">
              ${campaign.fundedAmount.toLocaleString()} raised of ${campaign.goalAmount.toLocaleString()} goal
            </p>
          </GlassCard>
        </div>

        <div className="space-y-4">
          <h4 className="font-semibold text-gray-900 flex items-center gap-2">
            <FiDollarSign className="h-4 w-4 text-emerald-600" /> Funding Tiers
          </h4>
          {Array.isArray(campaign.funding_tiers) && campaign.funding_tiers.map((tier, i) => (
            <GlassCard key={i} className="p-5 hover:shadow-lg transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <p className="font-semibold text-gray-900">{tier?.tier_name ?? 'Unnamed'}</p>
                <p className="text-xl font-bold text-emerald-600">{tier?.amount ?? 'N/A'}</p>
              </div>
              <p className="text-sm text-gray-600 mb-4">{tier?.perks ?? ''}</p>
              <Button className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-sm">
                <FiDollarSign className="mr-1 h-4 w-4" /> Fund This Tier
              </Button>
            </GlassCard>
          ))}
          {(!Array.isArray(campaign.funding_tiers) || campaign.funding_tiers.length === 0) && (
            <GlassCard className="p-6 text-center">
              <p className="text-sm text-gray-500">No funding tiers available.</p>
            </GlassCard>
          )}
        </div>
      </div>

      {/* Chat Widget */}
      <div className="fixed bottom-6 right-6 z-50">
        {chatOpen ? (
          <GlassCard className="w-80 sm:w-96 flex flex-col shadow-2xl" style={{ maxHeight: '500px' }}>
            <div className="p-4 border-b border-white/[0.18] flex items-center justify-between bg-gradient-to-r from-emerald-500 to-teal-600 rounded-t-[0.875rem]">
              <div className="flex items-center gap-2">
                <FiMessageCircle className="h-5 w-5 text-white" />
                <span className="font-semibold text-white text-sm">Funding Advisor</span>
              </div>
              <button onClick={() => setChatOpen(false)} className="text-white/80 hover:text-white">
                <FiMinimize2 className="h-4 w-4" />
              </button>
            </div>
            <ScrollArea className="flex-1 p-4" style={{ height: '320px' }}>
              <div className="space-y-3">
                {chatMessages.length === 0 && (
                  <div className="text-center py-8">
                    <FiMessageCircle className="h-8 w-8 text-emerald-300 mx-auto mb-2" />
                    <p className="text-xs text-gray-500">Ask me about funding tiers, product details, or how to contribute!</p>
                  </div>
                )}
                {chatMessages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${msg.role === 'user' ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-800'}`}>
                      <p>{msg.content}</p>
                      {msg.recommended_tier && (
                        <div className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-xs">
                          <span className="font-semibold text-amber-700">Recommended: </span>
                          <span className="text-amber-800">{msg.recommended_tier}</span>
                        </div>
                      )}
                      {msg.additional_info && (
                        <p className="mt-1 text-xs opacity-80">{msg.additional_info}</p>
                      )}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-gray-100 rounded-xl px-4 py-3 flex gap-1">
                      <div className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            </ScrollArea>
            <div className="p-3 border-t border-white/[0.18] flex gap-2">
              <Input
                placeholder="Ask about funding..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleChatSend() } }}
                className="flex-1 text-sm"
                disabled={chatLoading}
              />
              <Button
                size="sm"
                onClick={handleChatSend}
                disabled={chatLoading || !chatInput.trim()}
                className="bg-emerald-500 hover:bg-emerald-600 text-white"
              >
                <FiSend className="h-4 w-4" />
              </Button>
            </div>
          </GlassCard>
        ) : (
          <button
            onClick={() => setChatOpen(true)}
            className="h-14 w-14 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30 flex items-center justify-center hover:shadow-xl hover:scale-105 transition-all"
          >
            <FiMessageCircle className="h-6 w-6" />
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Feedback Screen ─────────────────────────────────────────────────────────
function FeedbackScreen({
  campaigns,
  onUpdateCampaign,
  activeAgentId,
  setActiveAgentId,
  sessionId,
  setSessionId,
  agentEvents,
}: {
  campaigns: Campaign[]
  onUpdateCampaign: (c: Campaign) => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  sessionId: string | null
  setSessionId: (id: string | null) => void
  agentEvents: ReturnType<typeof useLyzrAgentEvents>
}) {
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(campaigns[0]?.id ?? '')
  const [feedbackForm, setFeedbackForm] = useState({ rating: 0, review: '', pros: '', cons: '' })
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [analysis, setAnalysis] = useState<FeedbackAnalysis | null>(null)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [submitMsg, setSubmitMsg] = useState<string | null>(null)

  const selectedCampaign = campaigns.find((c) => c.id === selectedCampaignId)
  const feedbacks = selectedCampaign?.feedbacks ?? []

  const handleSubmitFeedback = () => {
    if (!selectedCampaign || feedbackForm.rating === 0 || !feedbackForm.review.trim()) {
      setSubmitMsg('Please select a campaign, set a rating, and write a review.')
      return
    }
    const newFeedback: FeedbackItem = {
      id: generateId(),
      rating: feedbackForm.rating,
      review: feedbackForm.review,
      pros: feedbackForm.pros,
      cons: feedbackForm.cons,
      submittedAt: new Date().toISOString().split('T')[0],
    }
    onUpdateCampaign({
      ...selectedCampaign,
      feedbacks: [...selectedCampaign.feedbacks, newFeedback],
    })
    setFeedbackForm({ rating: 0, review: '', pros: '', cons: '' })
    setSubmitMsg('Feedback submitted successfully!')
    setTimeout(() => setSubmitMsg(null), 3000)
  }

  const handleAnalyze = async () => {
    if (feedbacks.length === 0) {
      setAnalysisError('No feedback to analyze. Submit feedback first.')
      return
    }
    setAnalysisLoading(true)
    setAnalysisError(null)
    setAnalysis(null)
    setActiveAgentId(FEEDBACK_ANALYZER_ID)
    agentEvents.setProcessing(true)

    const feedbackText = feedbacks.map((f, i) => `Review ${i + 1}: Rating: ${f.rating}/5 | Review: ${f.review} | Pros: ${f.pros} | Cons: ${f.cons}`).join('\n')
    const message = `Analyze the following tester feedback for the campaign "${selectedCampaign?.campaign_name ?? 'Unknown'}":
${feedbackText}`

    const result = await callAIAgent(message, FEEDBACK_ANALYZER_ID)
    agentEvents.setProcessing(false)

    if (result.success) {
      if (result.session_id) setSessionId(result.session_id)
      const parsed = parseAgentResult(result)
      setAnalysis({
        overall_sentiment: parsed?.overall_sentiment ?? 'N/A',
        sentiment_score: parsed?.sentiment_score ?? 'N/A',
        average_rating: parsed?.average_rating ?? 'N/A',
        total_reviews_analyzed: parsed?.total_reviews_analyzed ?? String(feedbacks.length),
        key_themes: Array.isArray(parsed?.key_themes) ? parsed.key_themes : [],
        top_positives: Array.isArray(parsed?.top_positives) ? parsed.top_positives : [],
        top_negatives: Array.isArray(parsed?.top_negatives) ? parsed.top_negatives : [],
        executive_summary: parsed?.executive_summary ?? '',
        recommendations: Array.isArray(parsed?.recommendations) ? parsed.recommendations : [],
      })
    } else {
      setAnalysisError(result.error ?? 'Failed to analyze feedback.')
    }
    setAnalysisLoading(false)
    setActiveAgentId(null)
  }

  const sentimentColor = (sentiment: string) => {
    const s = (sentiment ?? '').toLowerCase()
    if (s.includes('positive') || s.includes('good') || s.includes('great')) return 'text-emerald-600 bg-emerald-50 border-emerald-200'
    if (s.includes('negative') || s.includes('bad') || s.includes('poor')) return 'text-red-600 bg-red-50 border-red-200'
    return 'text-amber-600 bg-amber-50 border-amber-200'
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Feedback Management</h2>
          <p className="text-sm text-gray-500 mt-1">Submit tester feedback and analyze insights</p>
        </div>
        {campaigns.length > 0 && (
          <select
            value={selectedCampaignId}
            onChange={(e) => { setSelectedCampaignId(e.target.value); setAnalysis(null) }}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>{c.campaign_name}</option>
            ))}
          </select>
        )}
      </div>

      {campaigns.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <FiBarChart2 className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No campaigns available</h3>
          <p className="text-sm text-gray-500">Create a campaign first to start collecting feedback.</p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Submit Feedback + Feedback List */}
          <div className="space-y-6">
            <GlassCard className="p-6 space-y-4">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2"><FiEdit3 className="h-4 w-4 text-emerald-600" /> Submit Feedback</h3>
              <div>
                <Label className="text-sm font-medium text-gray-700">Rating *</Label>
                <div className="mt-1"><StarRating value={feedbackForm.rating} onChange={(v) => setFeedbackForm((prev) => ({ ...prev, rating: v }))} /></div>
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-700">Review *</Label>
                <Textarea
                  placeholder="Share your testing experience..."
                  rows={3}
                  value={feedbackForm.review}
                  onChange={(e) => setFeedbackForm((prev) => ({ ...prev, review: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-sm font-medium text-gray-700">Pros</Label>
                  <Input
                    placeholder="What worked well?"
                    value={feedbackForm.pros}
                    onChange={(e) => setFeedbackForm((prev) => ({ ...prev, pros: e.target.value }))}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700">Cons</Label>
                  <Input
                    placeholder="What needs improvement?"
                    value={feedbackForm.cons}
                    onChange={(e) => setFeedbackForm((prev) => ({ ...prev, cons: e.target.value }))}
                    className="mt-1"
                  />
                </div>
              </div>
              <Button
                onClick={handleSubmitFeedback}
                disabled={feedbackForm.rating === 0 || !feedbackForm.review.trim()}
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white"
              >
                <FiSend className="mr-2 h-4 w-4" /> Submit Feedback
              </Button>
              {submitMsg && (
                <p className={`text-sm flex items-center gap-1 ${submitMsg.includes('success') ? 'text-emerald-600' : 'text-red-600'}`}>
                  {submitMsg.includes('success') ? <FiCheck className="h-4 w-4" /> : <FiAlertCircle className="h-4 w-4" />}
                  {submitMsg}
                </p>
              )}
            </GlassCard>

            <div>
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <FiMessageCircle className="h-4 w-4 text-emerald-600" /> Feedback ({feedbacks.length})
              </h3>
              {feedbacks.length === 0 ? (
                <GlassCard className="p-6 text-center">
                  <p className="text-sm text-gray-500">No feedback submitted yet for this campaign.</p>
                </GlassCard>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3 pr-2">
                    {feedbacks.map((fb) => (
                      <GlassCard key={fb.id} className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <StarRating value={fb.rating} readonly />
                          <span className="text-xs text-gray-400">{fb.submittedAt}</span>
                        </div>
                        <p className="text-sm text-gray-700 mb-2">{fb.review}</p>
                        <div className="flex gap-3 flex-wrap">
                          {fb.pros && (
                            <div className="flex items-center gap-1 text-xs text-emerald-600">
                              <FiThumbsUp className="h-3 w-3" /> {fb.pros}
                            </div>
                          )}
                          {fb.cons && (
                            <div className="flex items-center gap-1 text-xs text-red-500">
                              <FiThumbsDown className="h-3 w-3" /> {fb.cons}
                            </div>
                          )}
                        </div>
                      </GlassCard>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          </div>

          {/* Right: Analysis Panel */}
          <div className="space-y-6">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <FiBarChart2 className="h-4 w-4 text-emerald-600" /> Feedback Insights
                </h3>
                <Button
                  onClick={handleAnalyze}
                  disabled={analysisLoading || feedbacks.length === 0}
                  size="sm"
                  className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white"
                >
                  {analysisLoading ? (
                    <><FiLoader className="mr-1 h-4 w-4 animate-spin" /> Analyzing...</>
                  ) : (
                    <><FiActivity className="mr-1 h-4 w-4" /> Analyze Feedback</>
                  )}
                </Button>
              </div>

              {analysisError && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm mb-4">
                  <FiAlertCircle className="h-4 w-4 flex-shrink-0" /> {analysisError}
                </div>
              )}

              {analysisLoading && (
                <div className="space-y-4">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-8 w-2/3" />
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              )}

              {!analysis && !analysisLoading && !analysisError && (
                <div className="text-center py-8">
                  <FiBarChart2 className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm text-gray-500">Click &quot;Analyze Feedback&quot; to generate insights from tester reviews.</p>
                </div>
              )}

              {analysis && !analysisLoading && (
                <div className="space-y-5">
                  {/* Sentiment Overview */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-100 text-center">
                      <p className="text-xs text-gray-500 uppercase tracking-wider">Sentiment</p>
                      <p className="text-lg font-bold text-emerald-600">{analysis.overall_sentiment}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-teal-50 border border-teal-100 text-center">
                      <p className="text-xs text-gray-500 uppercase tracking-wider">Score</p>
                      <p className="text-lg font-bold text-teal-600">{analysis.sentiment_score}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-100 text-center">
                      <p className="text-xs text-gray-500 uppercase tracking-wider">Avg Rating</p>
                      <p className="text-lg font-bold text-amber-600">{analysis.average_rating}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-blue-50 border border-blue-100 text-center">
                      <p className="text-xs text-gray-500 uppercase tracking-wider">Reviews</p>
                      <p className="text-lg font-bold text-blue-600">{analysis.total_reviews_analyzed}</p>
                    </div>
                  </div>

                  {/* Executive Summary */}
                  {analysis.executive_summary && (
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Executive Summary</p>
                      <div className="text-sm text-gray-700 p-3 bg-gray-50 rounded-lg border border-gray-100">
                        {renderMarkdown(analysis.executive_summary)}
                      </div>
                    </div>
                  )}

                  {/* Key Themes */}
                  {analysis.key_themes.length > 0 && (
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Key Themes</p>
                      <div className="space-y-2">
                        {analysis.key_themes.map((theme, i) => (
                          <div key={i} className={`flex items-center justify-between p-3 rounded-lg border ${sentimentColor(theme?.sentiment ?? '')}`}>
                            <div>
                              <p className="font-medium text-sm">{theme?.theme ?? 'Unknown'}</p>
                              <p className="text-xs opacity-70">{theme?.mentions ?? '0'} mentions</p>
                            </div>
                            <Badge variant="outline" className="text-xs">{theme?.sentiment ?? 'neutral'}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Top Positives */}
                  {analysis.top_positives.length > 0 && (
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                        <FiThumbsUp className="h-3 w-3 text-emerald-500" /> Top Positives
                      </p>
                      <div className="space-y-1">
                        {analysis.top_positives.map((item, i) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-gray-700">
                            <FiCheck className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Top Negatives */}
                  {analysis.top_negatives.length > 0 && (
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                        <FiThumbsDown className="h-3 w-3 text-red-500" /> Top Negatives
                      </p>
                      <div className="space-y-1">
                        {analysis.top_negatives.map((item, i) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-gray-700">
                            <FiAlertCircle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recommendations */}
                  {analysis.recommendations.length > 0 && (
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Recommendations</p>
                      <div className="space-y-2">
                        {analysis.recommendations.map((rec, i) => (
                          <div key={i} className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 border border-blue-100 text-sm text-gray-700">
                            <FiChevronRight className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                            <span>{rec}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </GlassCard>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main Page Component ─────────────────────────────────────────────────────
export default function Page() {
  const [screen, setScreen] = useState<Screen>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null)
  const [sampleData, setSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [showActivity, setShowActivity] = useState(false)

  const agentEvents = useLyzrAgentEvents(sessionId)

  const displayCampaigns = sampleData ? [...SAMPLE_CAMPAIGNS, ...campaigns] : campaigns

  const handleCampaignCreated = (c: Campaign) => {
    setCampaigns((prev) => [...prev, c])
    setScreen('dashboard')
  }

  const handleSelectCampaign = (c: Campaign, mode: 'manage' | 'tester') => {
    setSelectedCampaign(c)
    setScreen(mode === 'manage' ? 'manage' : 'tester')
  }

  const handleUpdateCampaign = (updated: Campaign) => {
    setCampaigns((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
    if (selectedCampaign?.id === updated.id) setSelectedCampaign(updated)
    // also update sample campaigns in-place for session
  }

  const handleBack = () => {
    setSelectedCampaign(null)
    setScreen('dashboard')
  }

  const handleNavigate = (s: Screen) => {
    if (s !== 'manage' && s !== 'tester') {
      setSelectedCampaign(null)
    }
    setScreen(s)
  }

  return (
    <div
      className="min-h-screen font-sans"
      style={{ background: 'linear-gradient(135deg, hsl(160 40% 94%) 0%, hsl(180 35% 93%) 30%, hsl(160 35% 95%) 60%, hsl(140 40% 94%) 100%)' }}
    >
      <div className="flex min-h-screen">
        <Sidebar
          currentScreen={screen}
          onNavigate={handleNavigate}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <main className="flex-1 min-w-0">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 backdrop-blur-[16px] bg-white/60 border-b border-white/[0.18]">
            <div className="flex items-center justify-between px-4 sm:px-6 py-3">
              <div className="flex items-center gap-3">
                <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
                  <FiMenu className="h-5 w-5 text-gray-700" />
                </button>
                <h2 className="text-sm font-medium text-gray-700 hidden sm:block">
                  {screen === 'dashboard' && 'Dashboard'}
                  {screen === 'create' && 'Create Campaign'}
                  {screen === 'manage' && 'Campaign Management'}
                  {screen === 'tester' && 'Tester View'}
                  {screen === 'feedback' && 'Feedback'}
                </h2>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Label htmlFor="sample-toggle" className="text-xs text-gray-500 cursor-pointer">Sample Data</Label>
                  <Switch
                    id="sample-toggle"
                    checked={sampleData}
                    onCheckedChange={setSampleData}
                  />
                </div>
                <button
                  onClick={() => setShowActivity((prev) => !prev)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${showActivity ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  <FiActivity className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Agent Activity</span>
                  {agentEvents.isProcessing && <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />}
                </button>
              </div>
            </div>
          </header>

          <div className="flex flex-1">
            {/* Content */}
            <div className={`flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto ${showActivity ? 'lg:mr-0' : ''}`}>
              {screen === 'dashboard' && (
                <DashboardScreen
                  campaigns={displayCampaigns}
                  onNavigate={handleNavigate}
                  onSelectCampaign={handleSelectCampaign}
                />
              )}
              {screen === 'create' && (
                <CreateCampaignScreen
                  onCampaignCreated={handleCampaignCreated}
                  activeAgentId={activeAgentId}
                  setActiveAgentId={setActiveAgentId}
                  sessionId={sessionId}
                  setSessionId={setSessionId}
                  agentEvents={agentEvents}
                />
              )}
              {screen === 'manage' && selectedCampaign && (
                <ManageCampaignScreen
                  campaign={selectedCampaign}
                  onBack={handleBack}
                  onUpdateCampaign={handleUpdateCampaign}
                  activeAgentId={activeAgentId}
                  setActiveAgentId={setActiveAgentId}
                  sessionId={sessionId}
                  setSessionId={setSessionId}
                  agentEvents={agentEvents}
                />
              )}
              {screen === 'tester' && selectedCampaign && (
                <TesterViewScreen
                  campaign={selectedCampaign}
                  onBack={handleBack}
                  activeAgentId={activeAgentId}
                  setActiveAgentId={setActiveAgentId}
                  sessionId={sessionId}
                  setSessionId={setSessionId}
                  agentEvents={agentEvents}
                />
              )}
              {screen === 'feedback' && (
                <FeedbackScreen
                  campaigns={displayCampaigns}
                  onUpdateCampaign={handleUpdateCampaign}
                  activeAgentId={activeAgentId}
                  setActiveAgentId={setActiveAgentId}
                  sessionId={sessionId}
                  setSessionId={setSessionId}
                  agentEvents={agentEvents}
                />
              )}
              {(screen === 'manage' || screen === 'tester') && !selectedCampaign && (
                <div className="text-center py-16">
                  <FiAlertCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500 mb-4">No campaign selected.</p>
                  <Button variant="outline" onClick={() => setScreen('dashboard')}>Go to Dashboard</Button>
                </div>
              )}
            </div>

            {/* Agent Activity Panel */}
            {showActivity && (
              <div className="hidden lg:block w-80 border-l border-white/[0.18] bg-white/40 backdrop-blur-sm">
                <AgentActivityPanel
                  isConnected={agentEvents.isConnected}
                  events={agentEvents.events}
                  thinkingEvents={agentEvents.thinkingEvents}
                  lastThinkingMessage={agentEvents.lastThinkingMessage}
                  activeAgentId={agentEvents.activeAgentId}
                  activeAgentName={agentEvents.activeAgentName}
                  isProcessing={agentEvents.isProcessing}
                  className="h-[calc(100vh-57px)] rounded-none border-0"
                />
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
