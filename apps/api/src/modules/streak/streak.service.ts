import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StreakTipo } from '../../common/enums/streak-tipo.enum';
import { Streak } from './streak.entity';
import {
  computeStreakUpdate,
  computeStreakView,
  isValidActivityDay,
} from './streak.utils';

/** Resposta de GET /streak: estado vigente em São Paulo, calculado na leitura. */
export interface StreakVigente {
  id: string | null;
  groupId: string;
  tipo: StreakTipo;
  sequenciaAtual: number;
  maiorSequencia: number;
  ultimoRegistroEm: Date | null;
  periodoAtualValido: boolean;
  proximaMudancaEm: Date | null;
  criadoEm: Date | null;
  atualizadoEm: Date | null;
}

@Injectable()
export class StreakService {
  private readonly logger = new Logger(StreakService.name);

  constructor(
    @InjectRepository(Streak)
    private readonly streakRepository: Repository<Streak>,
  ) {}

  /**
   * Leitura sem gravação: não cria nem altera linha no banco.
   * O instante é obtido DEPOIS da consulta e nunca fica antes do último registro lido,
   * para o estado ser calculado sobre o mesmo recorte da linha (uma atividade gravada
   * durante a consulta não pode virar "registro no futuro" e zerar a resposta).
   * `agora` só existe para testes.
   */
  async getVigente(groupId: string, agora?: Date): Promise<StreakVigente> {
    const streak = await this.streakRepository.findOne({ where: { groupId } });
    let now = agora ?? new Date();
    const ultimo = streak?.ultimoRegistroEm ?? null;
    if (ultimo && now.getTime() < ultimo.getTime()) now = ultimo;
    const tipo = streak?.tipo ?? StreakTipo.DAILY;
    const view = computeStreakView(
      tipo,
      streak?.sequenciaAtual ?? 0,
      streak?.ultimoRegistroEm ?? null,
      now,
    );

    return {
      id: streak?.id ?? null,
      groupId,
      tipo,
      sequenciaAtual: view.sequenciaAtual,
      maiorSequencia: streak?.maiorSequencia ?? 0,
      ultimoRegistroEm: streak?.ultimoRegistroEm ?? null,
      periodoAtualValido: view.periodoAtualValido,
      proximaMudancaEm: view.proximaMudancaEm,
      criadoEm: streak?.criadoEm ?? null,
      atualizadoEm: streak?.atualizadoEm ?? null,
    };
  }

  async getOrCreate(groupId: string): Promise<Streak> {
    const existing = await this.streakRepository.findOne({ where: { groupId } });
    if (existing) return existing;

    // Insere ignorando conflito: se outra chamada criou a linha primeiro, lemos a dela.
    await this.streakRepository
      .createQueryBuilder()
      .insert()
      .values({
        groupId,
        tipo: StreakTipo.DAILY,
        sequenciaAtual: 0,
        maiorSequencia: 0,
        ultimoRegistroEm: null,
        periodoAtualValido: false,
      })
      .orIgnore()
      .execute();

    return this.streakRepository.findOneByOrFail({ groupId });
  }

  /**
   * Registra a atividade esperando a gravação, para a resposta já refletir o foguinho.
   * Uma falha aqui não derruba a operação do item: vira um log genérico e segue.
   */
  async registerActivitySafely(groupId: string): Promise<void> {
    try {
      await this.registerActivity(groupId);
    } catch (error) {
      const motivo = error instanceof Error ? error.name : 'erro desconhecido';
      this.logger.warn(`Não foi possível registrar a atividade do foguinho (${motivo}).`);
    }
  }

  async registerActivity(groupId: string): Promise<Streak> {
    const streak = await this.getOrCreate(groupId);
    const now = new Date();

    if (!isValidActivityDay(streak.tipo, now)) {
      return streak;
    }

    const update = computeStreakUpdate(
      streak.tipo,
      streak.sequenciaAtual,
      streak.maiorSequencia,
      streak.ultimoRegistroEm,
      now,
    );

    streak.sequenciaAtual = update.sequenciaAtual;
    streak.maiorSequencia = update.maiorSequencia;
    streak.periodoAtualValido = update.periodoAtualValido;
    streak.ultimoRegistroEm = now;

    return this.streakRepository.save(streak);
  }

  async setTipo(groupId: string, tipo: StreakTipo): Promise<Streak> {
    const streak = await this.getOrCreate(groupId);

    if (streak.tipo === tipo) {
      return streak;
    }

    streak.tipo = tipo;
    streak.sequenciaAtual = 0;
    streak.maiorSequencia = 0;
    streak.ultimoRegistroEm = null;
    streak.periodoAtualValido = false;

    return this.streakRepository.save(streak);
  }
}
