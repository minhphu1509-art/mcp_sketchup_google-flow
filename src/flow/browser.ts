import fs from 'node:fs';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';
import type { FlowSessionStatus } from '../types.js';
import { FLOW_SELECTORS } from './selectors.js';

export interface FlowBrowserOptions {
  flowUrl: string;
  cdpUrl: string;
  userDataDir: string;
}

export class FlowBrowserManager {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private connectedVia: 'cdp' | 'persistent' | 'none' = 'none';

  constructor(private readonly options: FlowBrowserOptions) {}

  private isFlowUrl(url: string): boolean {
    return (
      url.includes('flow.google.com') ||
      (url.includes('labs.google') && url.includes('flow'))
    );
  }

  async ensurePage(): Promise<Page> {
    if (this.page && !this.page.isClosed()) {
      return this.page;
    }

    // 1. Prefer attaching to an already-running Chrome instance via CDP
    try {
      this.browser = await chromium.connectOverCDP(this.options.cdpUrl, { timeout: 2500 });
      const contexts = this.browser.contexts();
      this.context = contexts[0] ?? (await this.browser.newContext({ acceptDownloads: true }));
      const existingFlowPage = this.context
        .pages()
        .find((p) => this.isFlowUrl(p.url()));

      this.page = existingFlowPage ?? this.context.pages()[0] ?? (await this.context.newPage());
      this.connectedVia = 'cdp';
    } catch {
      // 2. Fallback to launching system Chrome with a persistent profile
      fs.mkdirSync(this.options.userDataDir, { recursive: true });
      this.context = await chromium.launchPersistentContext(this.options.userDataDir, {
        channel: 'chrome',
        headless: false,
        acceptDownloads: true,
        viewport: { width: 1440, height: 900 },
      });
      this.page = this.context.pages()[0] ?? (await this.context.newPage());
      this.connectedVia = 'persistent';
    }

    const targetProjectMatch = this.options.flowUrl.match(/\/project\/([a-zA-Z0-9-]+)/);
    const targetProjectId = targetProjectMatch?.[1];
    const currentUrl = this.page.url();
    const isBroken404 = currentUrl.includes('/404');
    const onTargetProject = targetProjectId
      ? currentUrl.includes(targetProjectId)
      : this.isFlowUrl(currentUrl) && currentUrl.includes('/project/');

    if (isBroken404 || !onTargetProject) {
      await this.page.goto(this.options.flowUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(2500);

      // If landed on Flow home (no /project/ in URL) or 404, open the latest project automatically
      if (this.page.url().includes('/404')) {
        await this.page.goto('https://flow.google.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
        await this.page.waitForTimeout(2500);
      }
      if (!this.page.url().includes('/project/')) {
        const firstProjectLink = this.page.locator('a[href^="/project/"]').first();
        if (await firstProjectLink.isVisible().catch(() => false)) {
          await firstProjectLink.click();
          await this.page.waitForTimeout(2500);
        }
      }
    }

    return this.page;
  }

  async inspectSession(): Promise<FlowSessionStatus> {
    try {
      const page = await this.ensurePage();
      const url = page.url();

      if (
        url.includes('accounts.google.com') ||
        url.includes('signin') ||
        url.includes('flow.google.com/about')
      ) {
        return {
          state: 'AUTH_REQUIRED',
          connectedVia: this.connectedVia,
          currentUrl: url,
          message:
            'Google Flow requires sign-in. Please complete Google sign-in directly in the open Chrome window, open a Flow project, and retry.',
        };
      }

      for (const selector of FLOW_SELECTORS.signInHints) {
        const visible = await page.locator(selector).first().isVisible().catch(() => false);
        if (visible) {
          return {
            state: 'AUTH_REQUIRED',
            connectedVia: this.connectedVia,
            currentUrl: url,
            message:
              'Google Flow sign-in button detected. Please sign in manually in the open Chrome window and retry.',
          };
        }
      }

      const hasPromptInput = await this.hasAnyVisible(page, FLOW_SELECTORS.promptInput);
      const title = (await page.title().catch(() => '')) || undefined;
      const creditsAvailable = await this.readQuotedCredits(page);

      if (!hasPromptInput) {
        return {
          state: 'NO_PROJECT',
          connectedVia: this.connectedVia,
          currentUrl: url,
          projectTitle: title,
          creditsAvailable,
          message:
            'Signed into Google Flow, but no active project composer is open. Please open or create a project in Google Flow.',
        };
      }

      return {
        state: 'READY',
        connectedVia: this.connectedVia,
        currentUrl: url,
        projectTitle: title,
        creditsAvailable,
        message: 'Google Flow session is ready.',
      };
    } catch (error) {
      return {
        state: 'DISCONNECTED',
        connectedVia: 'none',
        message: `Unable to connect to Chrome for Google Flow: ${
          error instanceof Error ? error.message : String(error)
        }. Start Chrome with --remote-debugging-port=9222 or ensure Google Chrome is installed.`,
      };
    }
  }

  async readQuotedCredits(page: Page): Promise<number | null> {
    for (const selector of FLOW_SELECTORS.creditQuoteText) {
      const text = await page
        .locator(selector)
        .first()
        .textContent({ timeout: 1000 })
        .catch(() => null);
      if (!text) continue;
      const match = text.match(/(\d+)\s*credits?/i);
      if (match) {
        return Number.parseInt(match[1], 10);
      }
    }
    return null;
  }

  async hasAnyVisible(page: Page, selectors: readonly string[]): Promise<boolean> {
    for (const selector of selectors) {
      const visible = await page.locator(selector).first().isVisible().catch(() => false);
      if (visible) return true;
    }
    return false;
  }

  async createNewProject(): Promise<string> {
    const page = await this.ensurePage();
    await page.goto('https://flow.google.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);

    const newProjBtn = page
      .locator('button:has-text("New project"), button:has-text("Dự án mới"), a:has-text("New project")')
      .first();
    if (await newProjBtn.isVisible().catch(() => false)) {
      await newProjBtn.click();
      await page.waitForSelector('button[aria-label="Settings trigger"]', { timeout: 20000 }).catch(() => undefined);
    } else {
      const firstProj = page.locator('a[href^="/project/"]').first();
      if (await firstProj.isVisible().catch(() => false)) {
        await firstProj.click();
        await page.waitForSelector('button[aria-label="Settings trigger"]', { timeout: 20000 }).catch(() => undefined);
      }
    }
    return page.url();
  }

  async close(): Promise<void> {
    if (this.connectedVia === 'persistent' && this.context) {
      await this.context.close().catch(() => undefined);
    } else if (this.connectedVia === 'cdp' && this.browser) {
      await this.browser.close().catch(() => undefined);
    }
    this.page = null;
    this.context = null;
    this.browser = null;
    this.connectedVia = 'none';
  }
}
