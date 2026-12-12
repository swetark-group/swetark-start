import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { askAssistant, type AssistantProvider } from '@/services/assistant'

const LABEL: Record<AssistantProvider, string> = { claude: 'Claude', chatgpt: 'ChatGPT' }

export function AssistantPage() {
  const [provider, setProvider] = useState<AssistantProvider>('claude')
  const [question, setQuestion] = useState('')
  const ask = useMutation({ mutationFn: () => askAssistant(provider, question.trim()) })

  return (
    <>
      <PageHeader
        title="Study assistant"
        description="Ask a question about what you are studying. Proposed design PD-14.1."
      />
      <Alert className="mb-4">
        <AlertDescription>
          Answers are written by an AI and can be wrong, so check them against your course material. Only your
          question is sent to the provider, never your name, records or documents. Do not type personal or
          confidential information. The assistant is switched off while you are sitting an exam. Limit: 30
          questions a day.
        </AlertDescription>
      </Alert>
      <Card>
        <CardHeader>
          <CardTitle>Ask a question</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              ask.mutate()
            }}
          >
            <FormField label="Assistant">
              <NativeSelect
                value={provider}
                onChange={(e) => setProvider(e.target.value as AssistantProvider)}
              >
                <option value="claude">Claude</option>
                <option value="chatgpt">ChatGPT</option>
              </NativeSelect>
            </FormField>
            <FormField label="Your question">
              <Textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                maxLength={2000}
                rows={4}
                required
              />
            </FormField>
            <Button type="submit" disabled={ask.isPending || question.trim().length === 0}>
              {ask.isPending ? 'Asking…' : 'Ask'}
            </Button>
          </form>
          <div role="status" aria-live="polite" className="mt-4 text-sm">
            {ask.isError && <p className="text-destructive">{ask.error.message}</p>}
            {ask.data && (
              <div className="grid gap-1">
                <p className="text-muted-foreground">
                  Answer from {LABEL[ask.data.provider]} (AI-generated):
                </p>
                <p className="whitespace-pre-wrap">{ask.data.answer}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </>
  )
}
