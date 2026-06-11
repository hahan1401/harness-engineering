import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { BudgetStatus, BudgetsService } from './budgets.service';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { Budget } from './entities/budget.entity';

@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Post()
  set(@Body() dto: CreateBudgetDto): Promise<Budget> {
    return this.budgetsService.set(dto);
  }

  @Get(':month')
  findForMonth(@Param('month') month: string): Promise<BudgetStatus[]> {
    return this.budgetsService.findForMonth(month);
  }
}
