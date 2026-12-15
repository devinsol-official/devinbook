"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { useAuth } from "@/contexts/AuthContext"
import { api } from "@/lib/api"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import {
  Terminal,
  Cpu,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Shield,
  Zap,
  Key,
  RefreshCw,
  Eye,
  EyeOff,
  ChevronRight,
  ArrowRight,
  Bot,
  Layers,
  ListChecks,
  MessageSquareCode,
  Lock,
  Wallet,
  DollarSign,
  HelpCircle,
  CheckCircle2,
  FolderOpen,
  ArrowUpRight,
  Laptop,
  Apple,
  Globe,
  SlidersHorizontal,
  FileCode2,
  Play
} from "lucide-react"

export function McpContent() {
  const { user, updateUser } = useAuth()
  const { toast } = useToast()

  // State
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<"claude" | "cursor" | "custom">("claude")
  const [selectedOS, setSelectedOS] = useState<"mac" | "windows">("windows")
  const [apiKey, setApiKey] = useState<string>("")
  const [isKeyVisible, setIsKeyVisible] = useState(false)
  const [isGeneratingKey, setIsGeneratingKey] = useState(false)
  const [includeRealKey, setIncludeRealKey] = useState(true)
  const [activeTool, setActiveTool] = useState<string>("add_transaction")

  // Auto-detect OS on mount & initialize user API key
  useEffect(() => {
    if (typeof window !== "undefined") {
      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0 ||
                    navigator.userAgent.toUpperCase().indexOf("MAC") >= 0
      setSelectedOS(isMac ? "mac" : "windows")
    }
    if (user?.apiKey) {
      setApiKey(user.apiKey)
    }
  }, [user])

  // Copy helper
  const handleCopy = async (text: string, id: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        const textarea = document.createElement("textarea")
        textarea.value = text
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand("copy")
        document.body.removeChild(textarea)
      }
      setCopiedId(id)
      toast({
        title: "Copied to clipboard!",
        description: "Ready to paste into your configuration.",
      })
      setTimeout(() => setCopiedId(null), 2500)
    } catch {
      toast({
        title: "Copy failed",
        description: "Please copy the snippet manually.",
        variant: "destructive",
      })
    }
  }

  // Generate / Regenerate API Key
  const handleGenerateApiKey = async () => {
    setIsGeneratingKey(true)
    try {
      const res = await api.generateApiKey()
      const newKey = res.apiKey
      setApiKey(newKey)
      if (user) {
        updateUser({ ...user, apiKey: newKey })
      }
      toast({
        title: "API Key Generated!",
        description: "Your key has been updated and auto-filled below.",
      })
    } catch (err: any) {
      toast({
        title: "Failed to generate key",
        description: err.message || "Please make sure you are logged in.",
        variant: "destructive",
      })
    } finally {
      setIsGeneratingKey(false)
    }
  }

  // Display key used for snippets
  const snippetKey = (includeRealKey && apiKey) ? apiKey : "YOUR_DEVINBOOK_API_KEY"

  // Config paths
  const claudeConfigPathMac = "~/Library/Application Support/Claude/claude_desktop_config.json"
  const claudeConfigPathWin = "%APPDATA%\\Claude\\claude_desktop_config.json"
  const activeClaudeConfigPath = selectedOS === "mac" ? claudeConfigPathMac : claudeConfigPathWin

  // JSON snippets
  const claudeConfigJson = `{
  "mcpServers": {
    "devinbook": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://devinbook.devinsol.com/api/mcp",
        "--header",
        "Authorization: Bearer ${snippetKey}"
      ]
    }
  }
}`

  const cursorConfigJson = `{
  "mcpServers": {
    "devinbook": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://devinbook.devinsol.com/api/mcp",
        "--header",
        "Authorization: Bearer ${snippetKey}"
      ]
    }
  }
}`

  const curlTestCommand = `curl -X POST https://devinbook.devinsol.com/api/mcp \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${snippetKey}" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/list"
  }'`

  // Tools directory data
  const toolsList = [
    {
      id: "add_transaction",
      name: "add_transaction",
      badge: "Interactive & Safe",
      badgeColor: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
      description: "Logs a new income or expense transaction. To prevent miscategorized data, Claude is required to fetch and present your accounts and categories for your selection first.",
      params: ["amount (number)", "category_id (string)", "account_id (string)", "title (string)", "type (expense/income)"],
      examplePrompt: "I just spent $45 on groceries at Trader Joe's. Log this into DevinBook.",
    },
    {
      id: "list_accounts",
      name: "list_accounts",
      badge: "Real-time",
      badgeColor: "text-blue-400 bg-blue-500/10 border-blue-500/20",
      description: "Lists all configured bank accounts, credit cards, and cash wallets with their account IDs and default settings.",
      params: ["none"],
      examplePrompt: "Show me all my connected accounts and wallets.",
    },
    {
      id: "list_categories",
      name: "list_categories",
      badge: "Categorization",
      badgeColor: "text-purple-400 bg-purple-500/10 border-purple-500/20",
      description: "Fetches all user budget categories (e.g., Food & Dining, Rent, Travel, Freelance Income).",
      params: ["type: 'expense' | 'income' | 'all'"],
      examplePrompt: "What expense categories do I have set up in DevinBook?",
    },
    {
      id: "get_account_summary",
      name: "get_account_summary",
      badge: "Overview",
      badgeColor: "text-amber-400 bg-amber-500/10 border-amber-500/20",
      description: "Returns all-time financial statistics: total lifetime expenses, total income, net savings, total transactions, and category counts.",
      params: ["none"],
      examplePrompt: "Give me an overall executive summary of my financial state.",
    },
    {
      id: "get_expense_totals",
      name: "get_expense_totals",
      badge: "Analytics",
      badgeColor: "text-rose-400 bg-rose-500/10 border-rose-500/20",
      description: "Calculates spending and income for specific time windows (today, this_week, this_month, this_year, last_month, or custom) with grouping by category or date.",
      params: ["period: 'today' | 'this_month' | 'this_year' | 'custom'", "group_by: 'category' | 'day' | 'month'"],
      examplePrompt: "How much have I spent this month, and what is the breakdown by category?",
    },
    {
      id: "list_transactions",
      name: "list_transactions",
      badge: "Search & Filter",
      badgeColor: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
      description: "Searches past transactions by date range, minimum or maximum amounts, keyword in description, or category.",
      params: ["start_date", "end_date", "keyword", "min_amount", "max_amount", "limit"],
      examplePrompt: "Find all transactions over $100 from last month.",
    },
    {
      id: "create_category",
      name: "create_category",
      badge: "Management",
      badgeColor: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
      description: "Creates a brand-new budget category directly from conversation after user confirmation.",
      params: ["name (string)", "type: 'expense' | 'income'"],
      examplePrompt: "Create a new expense category named 'Gym & Fitness'.",
    },
  ]

  // Prompt suggestions
  const examplePrompts = [
    {
      title: "Monthly Spending Check",
      prompt: "How much did I spend this month, and what is my biggest category?",
      category: "Analytics",
    },
    {
      title: "Log Coffee / Food Expense",
      prompt: "I just bought coffee for $4.75. Add this transaction to DevinBook.",
      category: "Interactive Logging",
    },
    {
      title: "Financial Health Summary",
      prompt: "Give me an overview of my accounts and total net balance in DevinBook.",
      category: "Overview",
    },
    {
      title: "Find Specific Transactions",
      prompt: "Search for all transactions with 'Amazon' or amounts over $150 in the last 60 days.",
      category: "Search",
    },
    {
      title: "Expense Comparison",
      prompt: "Compare my expenses this month against last month and identify areas where I overspent.",
      category: "Insights",
    },
    {
      title: "New Category Setup",
      prompt: "Check if I have an 'Online Courses' category, and if not, create one for me.",
      category: "Budgeting",
    },
  ]

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-purple-500 selection:text-white">
      {/* Background glow effects */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-gradient-to-b from-[#8B5CF6]/20 via-[#D946EF]/10 to-transparent blur-[140px]" />
        <div className="absolute top-[40%] right-[-10%] w-[600px] h-[600px] bg-blue-600/10 blur-[160px]" />
        <div className="absolute bottom-10 left-[-10%] w-[500px] h-[500px] bg-purple-600/10 blur-[140px]" />
      </div>

      {/* Navigation Header */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-slate-950/80 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 relative">
                <img src="/logo.svg" alt="DevinBook" className="w-full h-full object-contain" />
              </div>
              <span className="font-bold text-lg text-white tracking-tight">DevinBook</span>
              <span className="text-[10px] uppercase font-black tracking-widest px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                MCP
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-400">
              <a href="#quickstart" className="hover:text-white transition-colors">Quickstart</a>
              <a href="#apikey" className="hover:text-white transition-colors">API Key</a>
              <a href="#workflow" className="hover:text-white transition-colors">How It Works</a>
              <a href="#tools" className="hover:text-white transition-colors">Available Tools</a>
              <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <Button asChild size="sm" className="h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-semibold text-xs">
                <Link href="/dashboard">
                  <Wallet className="w-3.5 h-3.5 mr-1.5 text-purple-400" />
                  Dashboard
                </Link>
              </Button>
            ) : (
              <Button asChild size="sm" className="h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-semibold text-xs">
                <Link href="/login?redirect=/mcp">
                  Sign In
                </Link>
              </Button>
            )}

            <Button asChild size="sm" className="h-9 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] hover:opacity-90 text-white font-bold text-xs shadow-lg shadow-purple-500/20">
              <a href="#quickstart">
                <Terminal className="w-3.5 h-3.5 mr-1.5" />
                Connect Claude
              </a>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-28 space-y-24">
        {/* Hero Section */}
        <section className="text-center space-y-6 pt-6 sm:pt-10 max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-slate-300 text-xs font-medium shadow-inner">
            <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Anthropic Model Context Protocol (MCP) Standard</span>
            <span className="text-slate-600">•</span>
            <span className="text-purple-400 font-semibold">v1.0 Ready</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white leading-[1.1]">
            Talk to your finances. <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#A78BFA] via-[#E879F9] to-[#F43F5E]">
              Directly inside Claude.
            </span>
          </h1>

          <p className="text-slate-400 text-base sm:text-xl font-normal max-w-2xl mx-auto leading-relaxed">
            Connect Claude Desktop, Cursor, and AI agents directly to your DevinBook account. Log expenses, analyze category breakdowns, and inspect balances with natural language.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
            <Button asChild size="lg" className="h-12 px-7 rounded-2xl bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] text-white font-bold text-sm shadow-xl shadow-purple-500/25 hover:opacity-95">
              <a href="#quickstart">
                <Zap className="w-4 h-4 mr-2" />
                Start Setup in 2 Minutes
              </a>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-12 px-6 rounded-2xl bg-slate-900/60 border-slate-800 hover:bg-slate-800 text-slate-200 font-semibold text-sm">
              <a href="#tools">
                <ListChecks className="w-4 h-4 mr-2 text-purple-400" />
                Explore 7 MCP Tools
              </a>
            </Button>
          </div>

          {/* Highlights Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-10 text-left">
            <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 backdrop-blur-sm">
              <Shield className="w-5 h-5 text-emerald-400 mb-2" />
              <div className="font-bold text-sm text-white">Private & Token-Secured</div>
              <div className="text-xs text-slate-400 mt-0.5">Stateless Bearer token auth. No credentials shared.</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 backdrop-blur-sm">
              <Bot className="w-5 h-5 text-blue-400 mb-2" />
              <div className="font-bold text-sm text-white">Zero Guesswork</div>
              <div className="text-xs text-slate-400 mt-0.5">Claude prompts for your account and category before saving.</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 backdrop-blur-sm">
              <RefreshCw className="w-5 h-5 text-purple-400 mb-2" />
              <div className="font-bold text-sm text-white">Live Multi-Device Sync</div>
              <div className="text-xs text-slate-400 mt-0.5">Transactions sync immediately across Web and Mobile.</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 backdrop-blur-sm">
              <Cpu className="w-5 h-5 text-rose-400 mb-2" />
              <div className="font-bold text-sm text-white">Universal Support</div>
              <div className="text-xs text-slate-400 mt-0.5">Claude Desktop, Cursor, Windsurf, Zed, and Cline.</div>
            </div>
          </div>
        </section>

        {/* Live Interactive API Key Section */}
        <section id="apikey" className="scroll-mt-24">
          <div className="rounded-3xl bg-gradient-to-b from-slate-900/90 to-slate-900/40 border border-slate-800 p-6 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-800/80">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                    <Key className="w-4 h-4" />
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white">Your Personal MCP API Key</h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-400">
                  This secret token authorizes Claude Desktop and IDE agents to communicate securely with your DevinBook account.
                </p>
              </div>

              {user ? (
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isGeneratingKey}
                    onClick={handleGenerateApiKey}
                    className="h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 font-semibold text-xs"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isGeneratingKey ? "animate-spin" : ""}`} />
                    {apiKey ? "Regenerate Key" : "Generate API Key"}
                  </Button>
                </div>
              ) : (
                <Button asChild size="sm" className="h-10 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs">
                  <Link href="/login?redirect=/mcp">
                    Log In to Access Your API Key
                  </Link>
                </Button>
              )}
            </div>

            <div className="pt-6 space-y-4">
              {user ? (
                apiKey ? (
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <div className="relative flex-1 bg-slate-950/80 border border-slate-800 rounded-2xl px-4 py-3 flex items-center justify-between font-mono text-xs sm:text-sm text-slate-200">
                        <span className="select-all truncate pr-16">
                          {isKeyVisible ? apiKey : "•".repeat(36)}
                        </span>
                        <div className="flex items-center gap-1.5 pl-2">
                          <button
                            type="button"
                            onClick={() => setIsKeyVisible(!isKeyVisible)}
                            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/80 transition-colors"
                            title={isKeyVisible ? "Hide key" : "Show key"}
                          >
                            {isKeyVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <Button
                        type="button"
                        onClick={() => handleCopy(apiKey, "api_key")}
                        className="h-12 sm:h-auto px-5 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shrink-0 shadow-lg shadow-purple-600/20"
                      >
                        {copiedId === "api_key" ? (
                          <>
                            <Check className="w-4 h-4 mr-1.5 text-emerald-300" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 mr-1.5" />
                            Copy Key
                          </>
                        )}
                      </Button>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 select-none">
                        <input
                          type="checkbox"
                          checked={includeRealKey}
                          onChange={(e) => setIncludeRealKey(e.target.checked)}
                          className="rounded border-slate-700 bg-slate-800 text-purple-600 focus:ring-purple-500 w-4 h-4"
                        />
                        <span>Auto-insert my actual API key in the configuration snippets below</span>
                      </label>
                      <span className="text-[11px] text-emerald-400 font-medium hidden sm:inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Key Ready for Claude
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-between p-4 rounded-2xl bg-slate-950/60 border border-slate-800 gap-4">
                    <div className="space-y-0.5 text-center sm:text-left">
                      <div className="font-semibold text-sm text-white">No active API key found</div>
                      <div className="text-xs text-slate-400">Click below to generate your personal DevinBook access token.</div>
                    </div>
                    <Button
                      type="button"
                      disabled={isGeneratingKey}
                      onClick={handleGenerateApiKey}
                      className="rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs"
                    >
                      <Zap className="w-3.5 h-3.5 mr-1.5" />
                      Generate API Key
                    </Button>
                  </div>
                )
              ) : (
                <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-xs sm:text-sm text-slate-300 text-center sm:text-left">
                    <span className="font-semibold text-white">Preview Mode: </span>
                    Showing placeholder <code className="px-1.5 py-0.5 rounded bg-slate-800 font-mono text-purple-300">YOUR_DEVINBOOK_API_KEY</code>. Sign in to DevinBook to auto-populate the config with your real key.
                  </div>
                  <Button asChild size="sm" className="rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-semibold shrink-0">
                    <Link href="/login?redirect=/mcp">
                      Sign In Now
                      <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                    </Link>
                  </Button>
                </div>
              )}

              {/* Endpoint Overview Pills */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Production MCP Endpoint</span>
                  <div className="flex items-center justify-between font-mono text-[11px] text-purple-300 truncate">
                    <span>https://devinbook.devinsol.com/api/mcp</span>
                    <button
                      onClick={() => handleCopy("https://devinbook.devinsol.com/api/mcp", "url_prod")}
                      className="text-slate-400 hover:text-white ml-2"
                      title="Copy URL"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Protocol Transport</span>
                  <div className="text-[11px] text-slate-300 font-medium">
                    Streamable HTTP (JSON-RPC 2.0)
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Authentication Method</span>
                  <div className="text-[11px] text-slate-300 font-medium">
                    Bearer Token Header
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Step-by-Step Setup Guides (Tabs) */}
        <section id="quickstart" className="scroll-mt-24 space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Simple 2-Minute Setup
            </h2>
            <p className="text-slate-400 text-sm sm:text-base max-w-xl mx-auto">
              Choose your preferred AI client below to view the ready-to-paste configuration.
            </p>
          </div>

          {/* Client Selector Tabs */}
          <div className="flex justify-center">
            <div className="p-1 rounded-2xl bg-slate-900 border border-slate-800 inline-flex gap-1 shadow-xl">
              <button
                type="button"
                onClick={() => setActiveTab("claude")}
                className={`px-4 sm:px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
                  activeTab === "claude"
                    ? "bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] text-white shadow-md"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/50"
                }`}
              >
                <Bot className="w-4 h-4" />
                Claude Desktop
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("cursor")}
                className={`px-4 sm:px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
                  activeTab === "cursor"
                    ? "bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] text-white shadow-md"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/50"
                }`}
              >
                <FileCode2 className="w-4 h-4" />
                Cursor & IDE Agents
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("custom")}
                className={`px-4 sm:px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
                  activeTab === "custom"
                    ? "bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] text-white shadow-md"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/50"
                }`}
              >
                <Terminal className="w-4 h-4" />
                Direct HTTP / cURL
              </button>
            </div>
          </div>

          {/* Tab 1: Claude Desktop */}
          {activeTab === "claude" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              {/* OS Toggle */}
              <div className="flex items-center justify-between bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center gap-3">
                  <Laptop className="w-5 h-5 text-purple-400" />
                  <div>
                    <div className="font-bold text-sm text-white">Select Your Operating System</div>
                    <div className="text-xs text-slate-400">Paths automatically adapt to macOS or Windows.</div>
                  </div>
                </div>

                <div className="flex gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setSelectedOS("windows")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      selectedOS === "windows"
                        ? "bg-purple-600 text-white shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Windows
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedOS("mac")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      selectedOS === "mac"
                        ? "bg-purple-600 text-white shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    macOS
                  </button>
                </div>
              </div>

              {/* Stepper Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Step 1 */}
                <div className="p-5 rounded-3xl bg-slate-900/50 border border-slate-800 space-y-3">
                  <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-300 font-black text-sm flex items-center justify-center border border-purple-500/30">
                    1
                  </div>
                  <h3 className="font-bold text-base text-white">Locate Config File</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Open your Claude Desktop configuration file. You can open it in any text editor (Notepad, VS Code, etc.).
                  </p>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 relative font-mono text-[11px] text-slate-300 break-all">
                    {activeClaudeConfigPath}
                    <button
                      type="button"
                      onClick={() => handleCopy(activeClaudeConfigPath, "path_claude")}
                      className="absolute right-2 top-2 p-1 text-slate-400 hover:text-white rounded bg-slate-900 border border-slate-800"
                      title="Copy path"
                    >
                      {copiedId === "path_claude" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="p-5 rounded-3xl bg-slate-900/50 border border-slate-800 space-y-3">
                  <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-300 font-black text-sm flex items-center justify-center border border-purple-500/30">
                    2
                  </div>
                  <h3 className="font-bold text-base text-white">Paste JSON Snippet</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Add the <code className="text-purple-300 font-mono">devinbook</code> block to your <code className="text-purple-300 font-mono">mcpServers</code> section using the code block below.
                  </p>
                  <div className="text-[11px] text-slate-400 bg-purple-500/10 border border-purple-500/20 rounded-xl p-2.5">
                    💡 Uses <code className="font-mono text-purple-300">mcp-remote</code> to automatically bridge Claude Desktop to our cloud server.
                  </div>
                </div>

                {/* Step 3 */}
                <div className="p-5 rounded-3xl bg-slate-900/50 border border-slate-800 space-y-3">
                  <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-300 font-black text-sm flex items-center justify-center border border-purple-500/30">
                    3
                  </div>
                  <h3 className="font-bold text-base text-white">Restart Claude</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Quit Claude Desktop completely (<kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px]">Cmd+Q</kbd> on Mac or right-click Tray icon &gt; Exit on Windows) and reopen it.
                  </p>
                  <div className="flex items-center gap-2 text-xs text-emerald-400 pt-1 font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Hammer icon (🔨) will appear in chat!
                  </div>
                </div>
              </div>

              {/* JSON Code Viewer */}
              <div className="rounded-3xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-2xl">
                <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-mono text-xs text-slate-300">
                    <span className="w-3 h-3 rounded-full bg-rose-500/80 inline-block" />
                    <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block" />
                    <span className="ml-2 text-slate-400">claude_desktop_config.json</span>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleCopy(claudeConfigJson, "claude_json")}
                    className="h-8 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs shadow-md"
                  >
                    {copiedId === "claude_json" ? (
                      <>
                        <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-300" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 mr-1.5" />
                        Copy Configuration
                      </>
                    )}
                  </Button>
                </div>

                <div className="p-5 font-mono text-xs sm:text-sm text-slate-200 overflow-x-auto leading-relaxed bg-slate-950/90">
                  <pre>{claudeConfigJson}</pre>
                </div>
              </div>
            </motion.div>
          )}

          {/* Tab 2: Cursor & IDE Agents */}
          {activeTab === "cursor" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              <div className="p-6 rounded-3xl bg-slate-900/50 border border-slate-800 space-y-4">
                <div className="space-y-1">
                  <h3 className="font-bold text-lg text-white">Configuring Cursor & Other AI Code Editors</h3>
                  <p className="text-xs sm:text-sm text-slate-400">
                    You can add DevinBook MCP to Cursor either globally in <span className="text-white font-medium">Cursor Settings &gt; Features &gt; MCP</span>, or per-project inside <code className="font-mono text-purple-300 bg-slate-950 px-1.5 py-0.5 rounded">.cursor/mcp.json</code>.
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-400">.cursor/mcp.json</span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleCopy(cursorConfigJson, "cursor_json")}
                      className="h-7 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold"
                    >
                      {copiedId === "cursor_json" ? <Check className="w-3 h-3 mr-1" /> : <Copy className="w-3 h-3 mr-1" />}
                      Copy
                    </Button>
                  </div>
                  <pre className="p-4 font-mono text-xs sm:text-sm text-slate-200 overflow-x-auto leading-relaxed">
                    {cursorConfigJson}
                  </pre>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                      Windsurf / Cascade
                    </div>
                    <div className="text-slate-400 text-[11px]">
                      Add the same command and arguments in Windsurf's <code className="font-mono text-slate-300">mcp_config.json</code> under MCP settings.
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                      Cline / Roo Code (VS Code)
                    </div>
                    <div className="text-slate-400 text-[11px]">
                      Paste the <code className="font-mono text-slate-300">devinbook</code> block into Cline's MCP Server settings tab.
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Tab 3: Custom / Direct HTTP */}
          {activeTab === "custom" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              <div className="p-6 rounded-3xl bg-slate-900/50 border border-slate-800 space-y-4">
                <div className="space-y-1">
                  <h3 className="font-bold text-lg text-white">Direct Streamable HTTP Transport</h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    DevinBook MCP server implements the official Streamable HTTP transport over standard JSON-RPC 2.0. You can query it directly with curl, Python, or custom agents.
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-400">Terminal cURL Test</span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleCopy(curlTestCommand, "curl_cmd")}
                      className="h-7 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold"
                    >
                      {copiedId === "curl_cmd" ? <Check className="w-3 h-3 mr-1" /> : <Copy className="w-3 h-3 mr-1" />}
                      Copy Command
                    </Button>
                  </div>
                  <pre className="p-4 font-mono text-xs text-slate-200 overflow-x-auto leading-relaxed">
                    {curlTestCommand}
                  </pre>
                </div>

                <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-xs text-slate-300 space-y-2">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-purple-400" />
                    OAuth 2.0 Discovery Endpoint
                  </div>
                  <p className="text-slate-400 leading-relaxed">
                    For clients supporting RFC 8414 OAuth 2.0 Server Metadata, discovery is published at:
                  </p>
                  <code className="block bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl text-purple-300 font-mono text-[11px] select-all">
                    https://devinbook.devinsol.com/api/oauth/.well-known/oauth-authorization-server
                  </code>
                </div>
              </div>
            </motion.div>
          )}
        </section>

        {/* How It Works & Interactive Safety Showcase */}
        <section id="workflow" className="scroll-mt-24 space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs uppercase font-extrabold tracking-widest text-purple-400">
              Interactive Safety Guard
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              How DevinBook MCP Works
            </h2>
            <p className="text-slate-400 text-sm sm:text-base max-w-xl mx-auto">
              Never worry about an AI randomly mislabeling an expense or debiting the wrong account.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left description */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-4">
                <div className="flex gap-3">
                  <div className="w-7 h-7 rounded-xl bg-purple-500/20 text-purple-300 flex items-center justify-center font-bold text-xs shrink-0 mt-1 border border-purple-500/30">
                    1
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base">You State the Transaction</h3>
                    <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                      "I just spent ₹250 on lunch with the team."
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-7 h-7 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center font-bold text-xs shrink-0 mt-1 border border-blue-500/30">
                    2
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base">Claude Inspects Your Setup</h3>
                    <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                      Claude calls <code className="text-blue-300 font-mono text-xs">list_accounts</code> and <code className="text-blue-300 font-mono text-xs">list_categories</code> behind the scenes to fetch your active choices.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-xs shrink-0 mt-1 border border-emerald-500/30">
                    3
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base">Claude Prompts for Confirmation</h3>
                    <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                      Instead of guessing, Claude asks you to choose the exact account (e.g. Bank vs Cash) and category (e.g. Food vs Entertainment).
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-7 h-7 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center font-bold text-xs shrink-0 mt-1 border border-rose-500/30">
                    4
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base">Verified Save</h3>
                    <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                      Once confirmed, Claude commits the transaction using verified IDs. It reflects on your DevinBook dashboard immediately.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Chat Mockup */}
            <div className="lg:col-span-7">
              <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 sm:p-6 shadow-2xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="font-bold text-white">Claude Desktop with DevinBook MCP</span>
                  </div>
                  <span className="text-slate-500 font-mono text-[11px]">Interactive Demonstration</span>
                </div>

                {/* Simulated Conversation */}
                <div className="space-y-4 text-xs sm:text-sm">
                  {/* User message */}
                  <div className="flex items-start gap-3 justify-end">
                    <div className="bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white rounded-2xl rounded-tr-sm px-4 py-3 max-w-[85%] sm:max-w-[75%] shadow-md">
                      Hey Claude, I just spent ₹250 on lunch with the team. Add it to DevinBook.
                    </div>
                  </div>

                  {/* Claude message */}
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-xl bg-slate-800 text-purple-400 flex items-center justify-center shrink-0 border border-slate-700">
                      <Bot className="w-4 h-4" />
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl rounded-tl-sm p-4 max-w-[90%] space-y-2 text-slate-200">
                      <p className="text-xs text-slate-400 flex items-center gap-1.5 font-mono">
                        <Terminal className="w-3.5 h-3.5 text-purple-400" />
                        Called list_accounts & list_categories
                      </p>
                      <p>
                        I'm ready to log <span className="font-bold text-white">₹250</span> for <span className="font-semibold text-purple-300">"Lunch with the team"</span>.
                      </p>
                      <div className="bg-slate-900/80 rounded-xl p-3 border border-slate-800 space-y-2 text-xs">
                        <div className="font-semibold text-slate-300">Please choose your account and category:</div>
                        <div className="space-y-1 text-slate-400">
                          <div>💳 <strong className="text-white">Account:</strong> 1. HDFC Bank (Savings) | 2. Main Wallet (Cash) | 3. Credit Card</div>
                          <div>🏷️ <strong className="text-white">Category:</strong> 1. Food & Dining | 2. Groceries | 3. Team Events</div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 italic">
                        Reply with your preference (e.g., "Food & Dining from HDFC Bank").
                      </p>
                    </div>
                  </div>

                  {/* User choice */}
                  <div className="flex items-start gap-3 justify-end">
                    <div className="bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white rounded-2xl rounded-tr-sm px-4 py-2.5 max-w-[85%] sm:max-w-[75%] shadow-md">
                      Food & Dining from HDFC Bank
                    </div>
                  </div>

                  {/* Claude confirmation */}
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-xl bg-slate-800 text-emerald-400 flex items-center justify-center shrink-0 border border-slate-700">
                      <Check className="w-4 h-4" />
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl rounded-tl-sm p-3.5 max-w-[90%] space-y-1 text-slate-200">
                      <p className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Transaction Created Successfully
                      </p>
                      <p className="text-xs text-slate-300">
                        Logged ₹250 under <strong>Food & Dining</strong> debited from <strong>HDFC Bank</strong>. Your new monthly dining total is ₹4,350.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Available Tools Directory */}
        <section id="tools" className="scroll-mt-24 space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs uppercase font-extrabold tracking-widest text-purple-400">
              Tool Reference
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              7 Powerful MCP Tools Included
            </h2>
            <p className="text-slate-400 text-sm sm:text-base max-w-xl mx-auto">
              DevinBook provides complete financial tools for reading analytics, querying history, and creating transactions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {toolsList.map((tool) => (
              <div
                key={tool.id}
                className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-purple-500/40 transition-all flex flex-col justify-between space-y-4 group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <code className="text-sm font-bold font-mono text-purple-300 group-hover:text-purple-200 transition-colors">
                      {tool.name}
                    </code>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${tool.badgeColor}`}>
                      {tool.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {tool.description}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-800/80">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
                    Example Prompt:
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300 font-medium italic relative group/ex">
                    "{tool.examplePrompt}"
                    <button
                      type="button"
                      onClick={() => handleCopy(tool.examplePrompt, tool.id)}
                      className="absolute right-2 top-2 p-1 text-slate-400 hover:text-white rounded bg-slate-900 border border-slate-800 opacity-0 group-hover/ex:opacity-100 transition-opacity"
                      title="Copy prompt"
                    >
                      {copiedId === tool.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Click-to-Copy Example Prompts */}
        <section className="space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Prompts to Try in Claude
            </h2>
            <p className="text-slate-400 text-xs sm:text-sm max-w-md mx-auto">
              Click any prompt to copy it directly to your clipboard and test your new MCP connection.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {examplePrompts.map((p, idx) => (
              <div
                key={idx}
                onClick={() => handleCopy(p.prompt, `prompt_${idx}`)}
                className="p-4 rounded-2xl bg-slate-900/50 border border-slate-800 hover:border-purple-500/50 hover:bg-slate-900 cursor-pointer transition-all space-y-2 group"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-purple-400 uppercase tracking-wider">{p.category}</span>
                  <span className="text-slate-500 group-hover:text-purple-300 transition-colors flex items-center gap-1 font-semibold">
                    {copiedId === `prompt_${idx}` ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-200 font-medium leading-relaxed">
                  "{p.prompt}"
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Frequently Asked Questions */}
        <section id="faq" className="scroll-mt-24 space-y-8 max-w-4xl mx-auto">
          <div className="text-center space-y-2">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-slate-400 text-sm max-w-md mx-auto">
              Everything you need to know about DevinBook's MCP integration.
            </p>
          </div>

          <div className="space-y-3">
            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
              <h3 className="font-bold text-white text-sm sm:text-base flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-purple-400 shrink-0" />
                Where do I find <code className="font-mono text-purple-300 text-xs">claude_desktop_config.json</code>?
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed pl-6">
                On Windows, press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px]">Win+R</kbd>, paste <code className="text-slate-200 font-mono text-xs">%APPDATA%\Claude</code> and hit Enter. On macOS, open Terminal and run <code className="text-slate-200 font-mono text-xs">open ~/Library/Application\ Support/Claude</code>. If the file doesn't exist yet, simply create a new file with that name.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
              <h3 className="font-bold text-white text-sm sm:text-base flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-purple-400 shrink-0" />
                Why doesn't the hammer/tools icon appear in Claude Desktop?
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed pl-6">
                1. Make sure Claude Desktop was completely quit and restarted (check task manager / dock to ensure no background instance was running).<br />
                2. Check your JSON formatting: make sure there are no missing commas or invalid brackets.<br />
                3. Ensure you have Node.js installed on your machine so <code className="font-mono text-purple-300 text-xs">npx</code> can execute the <code className="font-mono text-purple-300 text-xs">mcp-remote</code> bridge.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
              <h3 className="font-bold text-white text-sm sm:text-base flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-purple-400 shrink-0" />
                Should I use port 3000 or port 5000 when developing locally?
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed pl-6">
                For production, always use <code className="font-mono text-purple-300 text-xs">https://devinbook.devinsol.com/api/mcp</code>. When running local development servers, the Express backend serves MCP directly on port 5000 (<code className="font-mono text-purple-300 text-xs">http://localhost:5000/api/mcp</code>), while the Next.js frontend runs on port 3000 and proxies <code className="font-mono text-purple-300 text-xs">/api/mcp</code> to port 5000. Either local URL works seamlessly!
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
              <h3 className="font-bold text-white text-sm sm:text-base flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-purple-400 shrink-0" />
                Can Claude modify or delete my existing transactions?
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed pl-6">
                No. DevinBook's MCP server is strictly limited to querying information (<code className="font-mono text-xs">list_accounts</code>, <code className="font-mono text-xs">list_categories</code>, <code className="font-mono text-xs">get_expense_totals</code>, <code className="font-mono text-xs">list_transactions</code>) and appending new entries (<code className="font-mono text-xs">add_transaction</code>, <code className="font-mono text-xs">create_category</code>). Deleting or wiping transactions is impossible via MCP.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
              <h3 className="font-bold text-white text-sm sm:text-base flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-purple-400 shrink-0" />
                How do I revoke my API key?
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed pl-6">
                Simply click "Regenerate Key" at the top of this page or inside DevinBook Settings. Any previous key will be immediately invalidated.
              </p>
            </div>
          </div>
        </section>

        {/* Final CTA Card */}
        <section className="text-center p-8 sm:p-12 rounded-3xl bg-gradient-to-r from-purple-900/40 via-fuchsia-900/30 to-slate-900/80 border border-purple-500/30 shadow-2xl space-y-6 max-w-4xl mx-auto">
          <div className="space-y-2">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Ready to Upgrade Your AI Workflow?
            </h2>
            <p className="text-slate-300 text-sm sm:text-base max-w-lg mx-auto">
              Add the snippet to Claude Desktop now and start logging expenses with your voice and thoughts.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              size="lg"
              onClick={() => handleCopy(claudeConfigJson, "claude_cta")}
              className="h-12 px-8 rounded-2xl bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] text-white font-bold text-sm shadow-xl hover:opacity-95"
            >
              {copiedId === "claude_cta" ? (
                <>
                  <Check className="w-4 h-4 mr-2 text-emerald-300" />
                  Copied Claude Config!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 mr-2" />
                  Copy Claude Configuration
                </>
              )}
            </Button>

            <Button asChild variant="outline" size="lg" className="h-12 px-6 rounded-2xl bg-slate-900/80 border-slate-700 hover:bg-slate-800 text-slate-200 font-semibold text-sm">
              <Link href="/dashboard">
                Open DevinBook App
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
          </div>
        </section>

        {/* Devinsol Branding Footer */}
        <footer className="pt-8 border-t border-slate-900 flex flex-col items-center gap-6">
          <div className="flex items-center gap-8 text-xs font-bold uppercase tracking-widest text-slate-500">
            <Link href="/" className="hover:text-white transition-colors">Home</Link>
            <Link href="/dashboard" className="hover:text-white transition-colors">Dashboard</Link>
            <Link href="/pricing" className="hover:text-white transition-colors">Pricing</Link>
            <Link href="/blog" className="hover:text-white transition-colors">Blog</Link>
          </div>

          <div className="flex flex-col items-center gap-3">
            <Link
              href="https://devinsol.com/contact-us/?query-type=Product%20Inquiry&product=Devinbook"
              target="_blank"
              className="group flex items-center gap-2.5 transition-all duration-300"
            >
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest leading-none">
                Designed by <span className="text-slate-400 group-hover:text-purple-400 transition-colors">Devinsol</span>
              </span>
              <div className="w-5 h-5 relative flex items-center justify-center grayscale group-hover:grayscale-0 transition-all duration-500">
                <img
                  src="https://www.devinsol.com/images/logo@2x.webp"
                  alt="Devinsol"
                  className="w-4 h-4 object-contain"
                />
              </div>
            </Link>
            <p className="text-[10px] text-slate-600">
              © {new Date().getFullYear()} DevinBook by Devinsol. Model Context Protocol is an open standard created by Anthropic.
            </p>
          </div>
        </footer>
      </main>
    </div>
  )
}
