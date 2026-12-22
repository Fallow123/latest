---
title: "Patching can't wait for Patch Tuesday anymore"
description: Attackers now move within days of a flaw going public, and the most urgent fixes often arrive outside the monthly cycle. Here is why the monthly "super Tuesday" is over, and how to patch continuously instead.
date: 2026-12-22
author: Latest Solutions
tags:
  - Ivanti
  - Patch Management
  - Security
draft: false
---

For years, patching had a rhythm. Microsoft released its updates on the second Tuesday of the month, IT tested them for a week or two, and everything went out in one big push. A monthly "super Tuesday", followed by a long wait for the next one.

That rhythm no longer matches how attacks work. December 2026 showed it clearly.

## One month, two very different problems

Microsoft's December Patch Tuesday, on December 8, was enormous: [more than 1,300 vulnerabilities](https://www.vicarius.io/articles/microsoft-december-2026-patch-tuesday) needing customer action, 100 of them rated critical. No team can treat that many fixes as equally urgent.

At the same time, some of the month's most urgent problems didn't arrive on Patch Tuesday at all:

- **Exchange Outlook on the web:** a critical flaw that was already being exploited was published on December 6, with only a mitigation and no security update on release day.
- **IIS:** a critical flaw was fixed with an out-of-band update on December 10, two days after Patch Tuesday.
- **.NET Framework:** a critical flaw was fixed on Patch Tuesday, and attacks were reported the very next day.

If your process waits for the monthly cycle, two of those three would sit unpatched for weeks. The third would be exploited while it was still in testing.

## Attackers don't wait a month

The time between a flaw going public and attackers using it has collapsed. [Mandiant's research](https://cloud.google.com/blog/topics/threat-intelligence/time-to-exploit-trends-2023) found that the average time to exploit fell from 63 days in 2018 and 2019 to just 5 days in 2023. Looking at 2026, one [analysis of CISA's Known Exploited Vulnerabilities catalog](https://cylent.io/guides/time-to-exploit) puts the median gap between a flaw being published and it being confirmed as exploited at about 4 days.

Regulators have noticed. In June 2026, CISA's [Binding Operational Directive 26-04](https://www.bleepingcomputer.com/news/security/cisa-tells-govt-agencies-to-patch-critical-exploited-flaws-in-3-days/) gave US federal agencies as little as three days to fix the most dangerous exploited flaws on internet-facing systems. You don't have to be a federal agency to take the hint: three days is the new benchmark for what matters most.

## From "super Tuesday" to continuous patching

Patching continuously doesn't mean patching everything, every day. It means patching by risk, on a schedule that never stops.

**1. Know what you have, all the time.** You can't patch what you can't see. Keep a live inventory of every laptop, server and cloud workload, including the ones that rarely touch the office network.

**2. Rank by real risk, not by release date.** A flaw that is being exploited on an internet-facing server comes first, whatever day it was published. Risk-based tools, such as Ivanti RBVM, highlight the weaknesses attackers are actually using, so the team fixes those first.

**3. Have a fast lane.** Agree in advance on what counts as an emergency and who approves it, so an urgent fix can go out in hours, not wait for a change board that meets next month.

**4. Test in rings, all month long.** Send updates to a small pilot group first, then to wider groups on a rolling schedule. Problems show up early and small, and nothing waits for one big monthly push.

**5. Cover third-party apps too.** Browsers, PDF readers, Zoom and Java are where many gaps hide. Ivanti's patch catalog covers more than 800 software titles across Windows, macOS and Linux, tested before they reach you.

**6. Automate the routine.** Scheduled deployments, maintenance windows and automatic reports keep patching running whether or not someone remembers to start it, and free your team for the urgent cases.

## Where to start

Pick one change this month. For most teams, the biggest win is the fast lane: decide today how you will handle the next exploited flaw that lands on a Thursday afternoon. It will happen, and probably sooner than the next Patch Tuesday.

Patching is one of the things we help Ivanti clients with most. If you want to move from monthly pushes to continuous, risk-based patching, [book a discovery call](/ivanti-patch-management#contact) and we'll walk through your process with you.
