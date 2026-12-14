import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { resolveDatabaseSsl } from './common/config/environment';
import { throttlerOptions } from './common/config/throttling';
import { AccountThrottlerGuard } from './common/guards/account-throttler.guard';
import { AuthModule } from './modules/auth/auth.module';
import { GenerosModule } from './modules/generos/generos.module';
import { GroupsModule } from './modules/groups/groups.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { TemporadasModule } from './modules/temporadas/temporadas.module';
import { WatchItemsModule } from './modules/watch-items/watch-items.module';
import { StatsModule } from './modules/stats/stats.module';
import { TmdbModule } from './modules/tmdb/tmdb.module';
import { BooksModule } from './modules/books/books.module';
import { StreakModule } from './modules/streak/streak.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AchievementsModule } from './modules/achievements/achievements.module';
import { TheoModule } from './modules/theo/theo.module';
import { NudgesModule } from './modules/nudges/nudges.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot(throttlerOptions),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        url: configService.get<string>('DATABASE_URL'),
        autoLoadEntities: true,
        synchronize: false,
        // Supabase hospedado exige SSL (SNI); Postgres local não aceita.
        ssl: resolveDatabaseSsl(configService.get<string>('DATABASE_URL')),
      }),
      inject: [ConfigService],
    }),
    WatchItemsModule,
    StreakModule,
    StatsModule,
    TmdbModule,
    BooksModule,
    TemporadasModule,
    GenerosModule,
    ProfilesModule,
    GroupsModule,
    AuthModule,
    NotificationsModule,
    AchievementsModule,
    TheoModule,
    NudgesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    // a ordem importa: o limite usa a conta identificada pelo guard acima
    {
      provide: APP_GUARD,
      useClass: AccountThrottlerGuard,
    },
  ],
})
export class AppModule {}
