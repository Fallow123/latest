---
title: "New Year, cleaner queue: break-fix vs. service requests"
description: "Start the year by separating break-fix from service requests in TeamDynamix. Here is why ITIL treats them differently, and why your SLAs and reports should too."
date: 2026-12-29
author: "Latest Solutions"
image: "/images/blog/uploads/two-oak-doors-3d0f09.png"
imageAlt: "ITIL best practice for Incident and Requests"
tags:
  - "TeamDynamix"
  - "ITSM"
  - "ITIL"
draft: false
---

Happy New Year! It's the season for fresh starts, tidy desks and resolutions that might not survive February. Here is one worth keeping: stop putting everything your service desk does into one big pile called "tickets".

On the first morning back, one person can't connect to the VPN. Another needs a laptop for a new hire who starts in two weeks. Both contact the service desk and both get a ticket number, but they need different handling, different clocks and different reports.

## Something broke, or someone needs something

The simplest test is one question: **is something broken, or does someone need something?**

**Break-fix is an incident.** A service that was working has stopped, or isn't working as well as it should. The goal is to get the person working again quickly. For example:

- The VPN won't connect.
- A printer that worked before the holidays is now offline.
- Email is painfully slow for the whole finance team.

**A service request is a normal, expected ask.** Nothing has failed. The goal is to deliver what was asked for, correctly and when you said you would. For example:

- A laptop for a new hire.
- Access to a shared folder.
- A software installation from the approved list.

Some cases sit in the middle. A forgotten password stops someone working, but many teams treat the reset as a request because it is routine and follows the same steps every time. Either choice can work, as long as everyone makes the same one.

## Why ITIL keeps them apart

ITIL 4 describes incident management and service request management as two separate practices, because the work has a different purpose.

Incident work deals with the unexpected. Technicians diagnose, escalate and look for a workaround. If the same incident keeps returning, problem management looks for the cause.

Request work is predictable. You can define the steps, approvals and owners in advance, publish the request in a service catalog and automate much of it.

When the two are mixed, urgent faults wait behind routine orders, and simple requests get pulled into a troubleshooting process they never needed.

## Why the SLAs should be different

A service level agreement (SLA) is a promise about time, so it matters what you are timing.

**For incidents, the clock measures disruption.** Targets usually depend on impact and urgency: how many people are affected, and how badly. An outage across a department deserves a faster response than one faulty monitor.

**For requests, the clock measures delivery.** Targets should reflect the item itself. Folder access may only need a quick approval, while a laptop may depend on purchasing, shipping and setup.

Use one SLA for both and you will get one of two bad results. Set it for outages, and your team misses targets on laptops that were never late. Set it for laptops, and a serious outage can look on time while people sit idle.

ITIL doesn't tell you what the numbers should be. Agree on them with the business, based on what your team can really deliver.

## Why tracking them separately matters

Each type of work answers different questions for leadership.

**Incident reports show how reliable your services are:**

- Which services or devices fail most often?
- How long does it take to restore service?
- Which issues keep coming back?

**Request reports show demand and efficiency:**

- What do people ask for most?
- Where do approvals get stuck?
- Which requests are ready for self-service or automation?

Take a January spike in tickets. If it comes from new-hire requests, you may need better onboarding workflows. If it comes from failures after a holiday change, you have a reliability issue. A single ticket count can't tell you which.

## Set it up in TeamDynamix

You don't have to build this structure from scratch. TeamDynamix comes with [six classifications](https://www.teamdynamix.com/products/itsm/incidents-and-problems/): service request, incident, major incident, problem, change and release.

Think of classification as the route a ticket follows, and [ticket type](https://solutions.teamdynamix.com/TDClient/1965/Portal/KB/Article/17831/Understanding-Tickets-Foundational-Concepts) as the finer label that says what the work is about. You need both to be right for your reports to make sense.

It's also worth checking what new tickets start as. The default is [a setting your administrators control](https://solutions.teamdynamix.com/TDClient/1965/Portal/KB/?CategoryID=21887), and a poor choice can quietly skew a whole year of data.

## Five resolutions for your service desk

1. **Write a one-line rule.** "Broken is an incident, needed is a request" is a good start. Add your agreed answers for the gray areas.
2. **Give people two clear doors.** Put "Report a problem" and "Request something" side by side on your portal, in plain language.
3. **Review your SLAs.** Set incident targets by priority and request targets by item.
4. **Correct tickets early.** Users will sometimes choose the wrong door. Ask technicians to fix the classification at triage, then check that the SLA still fits.
5. **Split your reports.** Show incidents and requests separately from January, so you have a clean baseline for the rest of the year.

If five is too many, start with the first. The others are much easier once everyone agrees on the difference.

## Start the year with a cleaner queue

Latest Solutions is a TeamDynamix Certified Partner. We help teams configure [TeamDynamix ESM and PPM](/teamdynamix-esm), from classifications and catalogs to workflows and reporting. Our [ITIL training](/training-itil) and [TeamDynamix training](/training-teamdynamix) help your technicians put the rules into practice.

If your queue is still one big pile, [book a discovery call](/#contact) and we'll talk through where to begin. From all of us at Latest Solutions, we wish you a happy New Year.
