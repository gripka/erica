import cron, { ScheduledTask } from 'node-cron';
import { ReminderLogger, ReminderService } from './reminder.service';

export class ReminderScheduler {
  private task: ScheduledTask | null = null;
  private isRunning = false;

  constructor(
    private readonly reminderService: ReminderService,
    private readonly options: {
      cronExpression: string;
      timezone: string;
      logger?: ReminderLogger;
    },
  ) {}

  start(): void {
    if (this.task) {
      return;
    }

    if (!cron.validate(this.options.cronExpression)) {
      throw new Error(
        `Expressão cron inválida para lembretes: "${this.options.cronExpression}"`,
      );
    }

    this.task = cron.schedule(
      this.options.cronExpression,
      () => {
        void this.tick();
      },
      {
        timezone: this.options.timezone,
      },
    );

    this.options.logger?.info(
      {
        cronExpression: this.options.cronExpression,
        timezone: this.options.timezone,
      },
      'ReminderScheduler iniciado',
    );
  }

  async tick(): Promise<void> {
    if (this.isRunning) {
      return;
    }
    this.isRunning = true;
    try {
      await this.reminderService.runOnce();
    } catch (error) {
      this.options.logger?.error(
        { err: error instanceof Error ? error.message : String(error) },
        'Erro inesperado na execução do job de lembretes',
      );
    } finally {
      this.isRunning = false;
    }
  }

  stop(): void {
    if (this.task) {
      this.task.stop();
      this.task = null;
      this.options.logger?.info({}, 'ReminderScheduler encerrado');
    }
  }
}
