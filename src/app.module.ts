import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { BudgetsModule } from './budgets/budgets.module';
import { CategoriesModule } from './categories/categories.module';
import { ExpensesModule } from './expenses/expenses.module';

@Module({
  imports: [
    // Loads .env into process.env and makes ConfigService injectable everywhere.
    ConfigModule.forRoot({ isGlobal: true }),
    // Database connection, configured from DATABASE_URL at runtime.
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('DATABASE_URL'),
        // Auto-register entities declared via TypeOrmModule.forFeature([...]).
        autoLoadEntities: true,
        // Auto-create/update tables from entities. Convenient for learning/dev;
        // switch to real migrations before production.
        synchronize: config.get('NODE_ENV') !== 'production',
      }),
    }),
    CategoriesModule,
    ExpensesModule,
    BudgetsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
