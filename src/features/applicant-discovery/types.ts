export type AnswerStatus = 'answered' | 'skipped' | 'cleared'

export interface AdOption {
  id: string
  code: string
  label: string
  position: number
  is_other: boolean
  is_exclusive: boolean
}

export interface AdAnswer {
  status: AnswerStatus
  option_ids: string[]
  other_text: string | null
  last_modified_at: string
}

export interface AdQuestion {
  id: string
  code: string
  prompt: string
  selection: 'single' | 'multiple'
  position: number
  options: AdOption[]
  answer: AdAnswer | null
}

export interface AdSection {
  id: string
  code: string
  title: string
  position: number
  questions: AdQuestion[]
}

export interface AdVersion {
  id: string
  code: string
  name: string
  status?: string
  version_number?: number
  sections: AdSection[]
}

export interface AdSectionProgress {
  code: string
  title: string
  total: number
  answered: number
  status: 'not_started' | 'in_progress' | 'complete'
}

export interface AdProgress {
  answered: number
  total: number
  remaining: number
  percent: number
  sections: AdSectionProgress[]
  first_response_at: string | null
  last_modified_at: string | null
}

export interface MyQuestionnaire {
  published: boolean
  version?: AdVersion
  progress?: AdProgress
}
