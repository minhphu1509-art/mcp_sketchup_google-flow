import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from 'playwright-core';
import type { AspectRatio, DownloadQuality, FlowSessionStatus } from '../types.js';
import { FlowBrowserManager } from './browser.js';
import { FLOW_SELECTORS } from './selectors.js';

export interface FlowImageSubmission {
  prompt: string;
  referenceImages: string[];
  aspectRatio: AspectRatio;
  variants: number;
  downloadQuality: DownloadQuality;
  outputDir: string;
  outputPrefix: string;
  maxCredits: number;
}

export interface FlowVideoSubmission {
  prompt: string;
  firstFramePath: string;
  lastFramePath?: string;
  aspectRatio: AspectRatio;
  downloadQuality: DownloadQuality;
  outputDir: string;
  outputPrefix: string;
  maxCredits: number;
}

export interface FlowRenderOutcome {
  outputPaths: string[];
  quotedCredits?: number;
}

export interface IFlowController {
  checkStatus(): Promise<FlowSessionStatus>;
  createNewProject(): Promise<string>;
  renderImage(submission: FlowImageSubmission): Promise<FlowRenderOutcome>;
  renderVideo(submission: FlowVideoSubmission): Promise<FlowRenderOutcome>;
}

export class CreditLimitExceededError extends Error {
  constructor(
    public readonly quotedCredits: number,
    public readonly maxCredits: number,
  ) {
    super(
      `Google Flow quoted ${quotedCredits} credits, exceeding safety cap max_credits=${maxCredits}. Generation skipped before spending credits.`,
    );
    this.name = 'CreditLimitExceededError';
  }
}

export class FlowAuthRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FlowAuthRequiredError';
  }
}

export class FlowController implements IFlowController {
  constructor(private readonly browser: FlowBrowserManager) {}

  async checkStatus(): Promise<FlowSessionStatus> {
    return this.browser.inspectSession();
  }

  async createNewProject(): Promise<string> {
    return this.browser.createNewProject();
  }

  async renderImage(submission: FlowImageSubmission): Promise<FlowRenderOutcome> {
    const page = await this.requireReadyPage();
    fs.mkdirSync(submission.outputDir, { recursive: true });

    await this.clickFirstVisible(page, FLOW_SELECTORS.modeImageButton);
    await this.configureImageSettings(page, submission.aspectRatio, submission.downloadQuality);
    await this.clearPromptIngredients(page);
    await this.uploadFiles(page, submission.referenceImages);
    await this.fillPrompt(page, submission.prompt);

    const quotedCredits = await this.browser.readQuotedCredits(page);
    if (quotedCredits !== null && quotedCredits > submission.maxCredits) {
      throw new CreditLimitExceededError(quotedCredits, submission.maxCredits);
    }

    // Brief settle pause so uploaded ingredient thumbnails do not pollute post-generate media snapshot
    await page.waitForTimeout(800);
    const existingImageSrcs = await this.snapshotMediaSrcs(page);

    const generateBtn = await this.findFirstVisible(page, FLOW_SELECTORS.generateButton);
    if (!generateBtn) {
      throw new Error('Could not locate Google Flow Generate button. Ensure the Flow composer is open.');
    }
    await generateBtn.click();

    const outputPath = await this.waitForNewImageOrDownload(
      page,
      existingImageSrcs,
      submission.outputDir,
      `${submission.outputPrefix}.png`,
      submission.downloadQuality === 'upscaled',
      180_000,
    );

    return {
      outputPaths: [outputPath],
      quotedCredits: quotedCredits ?? 0,
    };
  }

  async renderVideo(submission: FlowVideoSubmission): Promise<FlowRenderOutcome> {
    const page = await this.requireReadyPage();
    fs.mkdirSync(submission.outputDir, { recursive: true });

    await this.clickFirstVisible(page, FLOW_SELECTORS.modeVideoButton);
    await this.configureVideoSettings(page, submission.aspectRatio);
    await this.clearPromptIngredients(page);
    const frames = submission.lastFramePath
      ? [submission.firstFramePath, submission.lastFramePath]
      : [submission.firstFramePath];
    await this.uploadFiles(page, frames);
    await this.fillPrompt(page, submission.prompt);

    const quotedCredits = await this.browser.readQuotedCredits(page);
    if (quotedCredits !== null && quotedCredits > submission.maxCredits) {
      throw new CreditLimitExceededError(quotedCredits, submission.maxCredits);
    }

    const generateBtn = await this.findFirstVisible(page, FLOW_SELECTORS.generateButton);
    if (!generateBtn) {
      throw new Error('Could not locate Google Flow Generate button for video rendering.');
    }
    await generateBtn.click();

    const outputPath = await this.waitForDownload(
      page,
      submission.outputDir,
      `${submission.outputPrefix}.mp4`,
      submission.downloadQuality === 'upscaled',
      300_000,
    );

    return {
      outputPaths: [outputPath],
      quotedCredits: quotedCredits ?? undefined,
    };
  }

  private async requireReadyPage(): Promise<Page> {
    const status = await this.browser.inspectSession();
    if (status.state !== 'READY') {
      throw new FlowAuthRequiredError(status.message);
    }
    return this.browser.ensurePage();
  }

  private async findFirstVisible(page: Page, selectors: readonly string[]): Promise<Locator | null> {
    for (const selector of selectors) {
      const loc = page.locator(selector).first();
      if (await loc.isVisible().catch(() => false)) {
        return loc;
      }
    }
    return null;
  }

  private async clickFirstVisible(page: Page, selectors: readonly string[]): Promise<void> {
    const loc = await this.findFirstVisible(page, selectors);
    if (loc) {
      await loc.click().catch(() => undefined);
      await page.waitForTimeout(400);
    }
  }

  private async dismissOverlay(page: Page): Promise<void> {
    const backdrop = page.locator('.cdk-overlay-backdrop-showing').first();
    if (await backdrop.isVisible().catch(() => false)) {
      await page.keyboard.press('Escape');
      await backdrop.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => undefined);
    }
  }

  private async openSettingsTrigger(page: Page): Promise<boolean> {
    await this.dismissOverlay(page);
    const candidates = [
      'button[aria-label="Settings trigger"]',
      'button:has-text("Nano Banana")',
      'button:has-text("Veo")',
      'button:has-text("Video ·")',
      'button:has-text("x1")',
    ];
    for (const sel of candidates) {
      const trigger = page.locator(sel).first();
      if (await trigger.isVisible().catch(() => false)) {
        await trigger.click();
        await page.waitForTimeout(400);
        return true;
      }
    }
    return false;
  }

  private async selectOverlayMode(page: Page, mode: 'Image' | 'Video'): Promise<void> {
    const modeSelectors =
      mode === 'Image'
        ? [
            '.cdk-overlay-container [role="tab"]:has-text("Image")',
            '.cdk-overlay-container [role="radio"]:has-text("Image")',
            '.cdk-overlay-container button:has-text("Image")',
            '.cdk-overlay-container button:has-text("Hình ảnh")',
          ]
        : [
            '.cdk-overlay-container [role="tab"]:has-text("Video")',
            '.cdk-overlay-container [role="radio"]:has-text("Video")',
            '.cdk-overlay-container button:has-text("Video")',
          ];

    for (const sel of modeSelectors) {
      const btn = page.locator(sel).first();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click();
        await page.waitForTimeout(350);
        return;
      }
    }
  }

  private async configureImageSettings(
    page: Page,
    aspectRatio: AspectRatio,
    downloadQuality: DownloadQuality,
  ): Promise<void> {
    if (!(await this.openSettingsTrigger(page))) return;

    // Auto-switch Google Flow composer mode to Image before setting ratio/quality
    await this.selectOverlayMode(page, 'Image');

    const ratioBtn = page
      .locator(
        `.cdk-overlay-container [role="radio"]:has-text("${aspectRatio}"), .cdk-overlay-container button:has-text("${aspectRatio}")`,
      )
      .first();
    if (await ratioBtn.isVisible().catch(() => false)) {
      await ratioBtn.click();
      await page.waitForTimeout(250);
    }

    if (downloadQuality === 'upscaled') {
      const highBtn = page
        .locator('.cdk-overlay-container [role="radio"]:has-text("High"), .cdk-overlay-container button:has-text("High")')
        .first();
      if (await highBtn.isVisible().catch(() => false)) {
        await highBtn.click();
        await page.waitForTimeout(250);
      }
    }

    await this.dismissOverlay(page);
  }

  private async configureVideoSettings(page: Page, aspectRatio: AspectRatio): Promise<void> {
    if (!(await this.openSettingsTrigger(page))) return;

    // Auto-switch Google Flow composer mode to Video
    await this.selectOverlayMode(page, 'Video');

    const ratioBtn = page
      .locator(
        `.cdk-overlay-container [role="radio"]:has-text("${aspectRatio}"), .cdk-overlay-container button:has-text("${aspectRatio}")`,
      )
      .first();
    if (await ratioBtn.isVisible().catch(() => false)) {
      await ratioBtn.click();
      await page.waitForTimeout(250);
    }

    await this.dismissOverlay(page);
  }

  private async clearPromptIngredients(page: Page): Promise<void> {
    await this.dismissOverlay(page);
    for (let round = 0; round < 10; round++) {
      const removed = await page.evaluate(() => {
        const textbox = document.querySelector('div[contenteditable="true"][role="textbox"]');
        if (!textbox) return false;
        let container = textbox.parentElement;
        for (let i = 0; i < 6 && container; i++) {
          const btns = Array.from(container.querySelectorAll('button')).filter((b) => {
            const txt = (b.innerText || '').trim().toLowerCase();
            const aria = (b.getAttribute('aria-label') || '').toLowerCase();
            return (
              txt === 'close' ||
              txt === 'cancel' ||
              aria.includes('remove') ||
              aria.includes('delete') ||
              aria.includes('clear')
            );
          });
          if (btns.length > 0) {
            btns[0].click();
            return true;
          }
          container = container.parentElement;
        }
        return false;
      });
      if (!removed) break;
      await page.waitForTimeout(250);
    }
  }

  private async countPromptChips(page: Page): Promise<number> {
    return page.evaluate(() => {
      const textbox = document.querySelector('div[contenteditable="true"][role="textbox"]');
      if (!textbox) return 0;
      let container = textbox.parentElement;
      for (let i = 0; i < 5 && container; i++) {
        const imgs = container.querySelectorAll('img');
        if (imgs.length > 0) return imgs.length;
        container = container.parentElement;
      }
      return 0;
    });
  }

  private async uploadFiles(page: Page, filePaths: string[]): Promise<void> {
    const existingFiles = filePaths.filter((fp) => fs.existsSync(fp));
    if (existingFiles.length === 0) return;

    for (const filePath of existingFiles) {
      await this.uploadSingleFile(page, filePath);
    }
  }

  private async uploadSingleFile(page: Page, filePath: string): Promise<void> {
    const fileName = path.basename(filePath);
    const beforeChips = await this.countPromptChips(page);
    await this.dismissOverlay(page);

    let uploaded = false;
    const addBtn = await this.findFirstVisible(page, FLOW_SELECTORS.addIngredientsButton);

    if (addBtn) {
      await addBtn.click();
      await page.waitForTimeout(600);

      const alreadyOption = page
        .locator(`.cdk-overlay-container button[role="option"]:has-text("${fileName}")`)
        .first();
      if (await alreadyOption.isVisible().catch(() => false)) {
        uploaded = true;
      } else {
        const uploadItem = await this.findFirstVisible(page, FLOW_SELECTORS.uploadFromDeviceButton);
        if (uploadItem) {
          const menuChooserPromise = page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null);
          await uploadItem.click();
          const menuChooser = await menuChooserPromise;
          if (menuChooser) {
            await menuChooser.setFiles([filePath]);
            uploaded = true;
          }
        }
      }
    }

    if (!uploaded) {
      for (const selector of FLOW_SELECTORS.fileInput) {
        const input = page.locator(selector).first();
        const count = await input.count().catch(() => 0);
        if (count > 0) {
          await input.setInputFiles([filePath]);
          uploaded = true;
          break;
        }
      }
    }

    if (!uploaded) return;

    const uploadingIndicator = page.locator('.cdk-overlay-container :text("Uploading")').first();
    await uploadingIndicator.waitFor({ state: 'hidden', timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(1200);

    const exactOption = page
      .locator(`.cdk-overlay-container button[role="option"]:has-text("${fileName}")`)
      .first();
    if (await exactOption.isVisible().catch(() => false)) {
      await exactOption.click();
      await page.waitForTimeout(400);
    }

    const addToPromptBtn = page
      .locator('.cdk-overlay-container button:has-text("Add to prompt")')
      .first();
    if (await addToPromptBtn.isVisible().catch(() => false)) {
      await addToPromptBtn.click().catch(() => undefined);
      await page.waitForTimeout(700);
    }

    await this.dismissOverlay(page);
    await page.waitForTimeout(300);

    const afterChips = await this.countPromptChips(page);
    if (afterChips <= beforeChips) {
      throw new Error(`Failed to attach reference ingredient ${fileName} to Google Flow prompt.`);
    }
  }

  private async fillPrompt(page: Page, prompt: string): Promise<void> {
    const backdrop = page.locator('.cdk-overlay-backdrop-showing').first();
    if (await backdrop.isVisible().catch(() => false)) {
      await page.keyboard.press('Escape');
      await backdrop.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => undefined);
    }

    const box = await this.findFirstVisible(page, FLOW_SELECTORS.promptInput);
    if (!box) {
      throw new Error('Could not locate Google Flow prompt input box.');
    }
    await box.click();
    await page.keyboard.press('Control+A').catch(() => undefined);
    await page.keyboard.press('Backspace').catch(() => undefined);
    await page.keyboard.insertText(prompt);
    await page.waitForTimeout(500);
  }

  private async snapshotMediaSrcs(page: Page): Promise<Set<string>> {
    const srcs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('img'))
        .filter((img) => img.src && img.src.includes('flow.google.com/asb/'))
        .map((img) => img.src),
    );
    return new Set(srcs);
  }

  private async waitForNewImageOrDownload(
    page: Page,
    existingSrcs: Set<string>,
    outputDir: string,
    defaultFileName: string,
    preferUpscaled: boolean,
    timeoutMs: number,
  ): Promise<string> {
    const deadline = Date.now() + timeoutMs;
    await page.waitForTimeout(8000);

    while (Date.now() < deadline) {
      // 1. Detect newly generated high-res image in Flow's media grid (skip small 512px upload thumbnails)
      const newSrc = await page.evaluate((known: string[]) => {
        const knownSet = new Set(known);
        const imgs = Array.from(document.querySelectorAll('img')).filter(
          (img) =>
            img.complete &&
            Math.max(img.naturalWidth, img.naturalHeight) >= 700 &&
            img.src &&
            img.src.includes('flow.google.com/asb/') &&
            !knownSet.has(img.src),
        );
        return imgs.length > 0 ? imgs[0].src : null;
      }, Array.from(existingSrcs));

      if (newSrc) {
        const targetPath = path.join(outputDir, defaultFileName);
        const fullResSrc = preferUpscaled
          ? newSrc.replace(/=[sw]\d+(-[^&?]*)?$/, '=s2048')
          : newSrc;
        // Download via browser context so Google auth cookies are included
        let response = await page.context().request.get(fullResSrc).catch(() => null);
        if (!response || !response.ok()) {
          response = await page.context().request.get(newSrc);
        }
        if (response.ok()) {
          const buffer = await response.body();
          if (buffer.length > 50_000) {
            fs.writeFileSync(targetPath, buffer);
            return targetPath;
          }
        }
      }

      // 2. Fallback: explicit download button if visible
      const selectors = preferUpscaled
        ? [...FLOW_SELECTORS.upscaleDownloadButton, ...FLOW_SELECTORS.downloadButton]
        : [...FLOW_SELECTORS.downloadButton];
      const btn = await this.findFirstVisible(page, selectors);
      if (btn) {
        const downloadPromise = page.waitForEvent('download', { timeout: 15_000 }).catch(() => null);
        await btn.click().catch(() => undefined);
        const download = await downloadPromise;
        if (download) {
          const suggested = download.suggestedFilename();
          const ext = path.extname(suggested) || path.extname(defaultFileName);
          const targetPath = path.join(
            outputDir,
            path.basename(defaultFileName, path.extname(defaultFileName)) + ext,
          );
          await download.saveAs(targetPath);
          return targetPath;
        }
      }

      await page.waitForTimeout(2500);
    }

    throw new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s waiting for Google Flow image output.`);
  }

  private async waitForDownload(
    page: Page,
    outputDir: string,
    defaultFileName: string,
    preferUpscaled: boolean,
    timeoutMs: number,
  ): Promise<string> {
    const deadline = Date.now() + timeoutMs;
    const selectors = preferUpscaled
      ? [...FLOW_SELECTORS.upscaleDownloadButton, ...FLOW_SELECTORS.downloadButton]
      : [...FLOW_SELECTORS.downloadButton];

    while (Date.now() < deadline) {
      const btn = await this.findFirstVisible(page, selectors);
      if (btn) {
        const downloadPromise = page.waitForEvent('download', { timeout: 60_000 });
        await btn.click();
        const download = await downloadPromise;
        const suggested = download.suggestedFilename();
        const ext = path.extname(suggested) || path.extname(defaultFileName);
        const targetPath = path.join(
          outputDir,
          path.basename(defaultFileName, path.extname(defaultFileName)) + ext,
        );
        await download.saveAs(targetPath);
        return targetPath;
      }
      await page.waitForTimeout(2500);
    }

    throw new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s waiting for Google Flow output download.`);
  }
}
