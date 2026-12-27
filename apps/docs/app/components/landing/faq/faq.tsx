/** FAQ accordion (`velora-faq-accordion`) with the landing page's questions. */
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@specemit/ui'
import { faqItems, renderAnswer } from './faq-items'
import { gutter } from '../gutter'
import './styles.css'

export const Faq = () => (
  <section
    id="faq"
    aria-labelledby="faq-title"
    className={`velora-faq-section scroll-mt-16 before:hidden ${gutter}`}
  >
    <div className="velora-faq-inner">
      <div className="velora-faq-heading">
        <h2 id="faq-title" className="velora-faq-title">
          Questions before the first run
        </h2>
      </div>
      <div className="velora-faq-questions">
        <div className="velora-faq-surface !rounded-[14px]">
          <Accordion type="single" collapsible>
            {faqItems.map((item) => (
              <AccordionItem key={item.question} value={item.question}>
                <AccordionTrigger className="text-base font-medium focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent>
                  <p className="max-w-prose text-base leading-7 text-muted-foreground">
                    {renderAnswer(item.answer)}
                  </p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </div>
  </section>
)
