# Mark XI accessibility review

The review covered Omega and Midnight in Chromium. It included 35 targeted browser checks from `tests/e2e.mjs`, a separate axe-core 4.10.3 scan, and inspection of desktop and mobile screenshots. It did not include a physical phone, screen reader testing or other browser engines. These results do not establish WCAG conformance.

## Readability

The seven example titles retain their size and use Fraunces at weight 500 with no dimming. Side-panel taglines are 10% smaller. The two-column layout uses 95% of the body size for explanatory text. The single-column layout keeps the original size. The answer labels and 24 px controls are unchanged.

The lowest sampled title contrast across the seven examples exceeded the project's 4.5:1 target in each case.

| Theme | 1280 px English | 320 px Slovenian |
| --- | ---: | ---: |
| Omega | 7.01:1 | 6.08:1 |
| Midnight | 6.49:1 | 6.49:1 |

Test XI1 centers each title, checks the active navigation item and samples the rendered background behind the text. Values can vary with the glass background. The N19 checks also covered secondary text and controls with the panels open.

## Interaction and reflow

- The active navigation marker could stay on Numeric input when the IF title was centered on a narrow phone. The observer now compares the visible sections at the same scroll position. XI1 covers this case.
- Keyboard navigation, focus indicators, the skip link, disclosure buttons, the compact menu, reduced motion and forced colors passed the targeted checks.
- With expanded panels, both languages fit 640 × 400 and 320 × 200 CSS pixel viewports, equivalent to a 1280 × 800 window at 200% and 400% zoom. XI2 also applies increased line, letter, word and paragraph spacing.
- Sixteen automated scans covered both languages, both themes, 320 and 1280 px widths, and collapsed and expanded states. axe-core reported no violations under the WCAG A and AA rule tags tested. It flagged contrast for manual review, so the browser tests sampled the backgrounds separately.

For a follow-up check with assistive technology, use a screen reader to navigate the seven headings, open Uses and settings, change the IF drink and confirm that the new follow-up is announced.
