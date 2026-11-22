'use client';

import { motion } from 'motion/react';
import { waiterChat } from './ai-demo-content';
import { AiBar, AiChip } from './ai-phone-parts';

/** The length of this demo, as the AI section's rotation shows it. */
export const aiWaiterDemoLength = 9000;

/** When each piece of the chat comes in, in seconds: the guest, the waiter, and so on. */
const comesInAt = [0, 0.8, 1.3, 2.2, 3];

/**
 * "An AI waiter in 100+ languages" (SPEC-0002, FR34; the mock-up): a guest's chat in
 * French — a question, an answer that sells, two suggestions, another question.
 */
export function AiWaiterDemo() {
  return (
    <div className="flex h-full flex-col gap-2.5">
      <AiBar title={waiterChat.title}>
        <AiChip>{waiterChat.language}</AiChip>
      </AiBar>
      <div lang="fr" className="grid content-start gap-2 overflow-hidden">
        {waiterChat.messages.map((message, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.4,
              ease: 'easeOut',
              delay: comesInAt[index],
            }}
            className={
              message.from === 'guest'
                ? 'max-w-[88%] justify-self-end rounded-[16px_16px_4px_16px] bg-(--ink) px-3 py-2.5 text-[13.5px] leading-[1.45] text-(--paper)'
                : message.from === 'waiter'
                  ? 'max-w-[88%] justify-self-start rounded-[16px_16px_16px_4px] bg-(--paper-tint) px-3 py-2.5 text-[13.5px] leading-[1.45]'
                  : 'flex flex-wrap gap-1.5'
            }
          >
            {message.from === 'suggestions'
              ? waiterChat.suggestions.map((suggestion) => (
                  <span
                    key={suggestion}
                    className="rounded-full bg-(--apricot-soft) px-2.5 py-2 text-xs leading-none font-bold text-(--ingredient)"
                  >
                    {suggestion}
                  </span>
                ))
              : message.text}
          </motion.div>
        ))}
      </div>
      <div
        lang="fr"
        className="mt-auto flex items-center justify-between rounded-full border border-(--line) px-3 py-2.5 text-[13.5px] text-(--ink-soft)"
      >
        <span>{waiterChat.inputPlaceholder}</span>
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-full bg-(--pomegranate)"
        >
          🎤
        </span>
      </div>
    </div>
  );
}
