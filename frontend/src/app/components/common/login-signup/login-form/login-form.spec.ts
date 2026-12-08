import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Component } from '@angular/core';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { LoginForm } from './login-form';
import { PopUpService } from '../../../../shared/pop-up';

// o login navega pra home do tipo da conta: rotas vazias so pra navegacao nao falhar no teste
@Component({ template: '' })
class TelaVazia {}

describe('LoginForm', () => {
  let component: LoginForm;
  let fixture: ComponentFixture<LoginForm>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginForm],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([
          { path: 'driver-home', component: TelaVazia },
          { path: 'responsible-route', component: TelaVazia },
        ])],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginForm);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function botao(texto: string) {
    return [...fixture.nativeElement.querySelectorAll('button')].find((b: HTMLButtonElement) => b.textContent?.includes(texto)) as HTMLButtonElement;
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('"Entrar" manda o login uma vez só', async () => {
    fixture.componentRef.setInput('tipoUsuario', 'responsavel');
    fixture.detectChanges();
    component.enteredCPF = '355.231.801-14';
    component.enteredPass = 'Senha@123';
    botao('Entrar').click();
    const reqs = http.match('/api/auth/login');
    expect(reqs.length).toBe(1);
    reqs[0].flush({}, { status: 401, statusText: 'Unauthorized' });
  });

  // token falso so com o que o front le (sub e roles); a assinatura nao e conferida no front
  function tokenCom(role: string) {
    const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
    const exp = Math.floor(Date.now() / 1000) + 900;
    return `${b64({ alg: 'HS256' })}.${b64({ sub: 'id-1', roles: [role], exp })}.assinatura`;
  }

  function entrarComo(aba: string, role: string) {
    fixture.componentRef.setInput('tipoUsuario', aba);
    fixture.detectChanges();
    component.enteredCPF = '355.231.801-14';
    component.enteredPass = 'Senha@123';
    component.login();
    http.expectOne('/api/auth/login').flush({ token: tokenCom(role), expiresIn: 900, refreshToken: 'r', refreshExpiresIn: 1 });
  }

  function avisos() {
    return TestBed.inject(PopUpService).popups().filter((p) => p.title === 'Tipo de conta diferente');
  }

  describe('aba escolhida x tipo da conta', () => {
    afterEach(() => localStorage.clear());

    it('aba "Responsável" com CPF de motorista avisa que entrou como motorista', () => {
      entrarComo('responsavel', 'ROLE_DRIVER');
      expect(avisos().map((p) => p.message)).toEqual(['Este CPF é de uma conta de motorista, então você entrou como motorista.']);
    });

    it('aba "Motorista" com CPF de responsável avisa que entrou como responsável', () => {
      entrarComo('motorista', 'ROLE_RESPONSIBLE');
      expect(avisos().map((p) => p.message)).toEqual(['Este CPF é de uma conta de responsável, então você entrou como responsável.']);
    });

    it('aba certa não mostra aviso', () => {
      entrarComo('motorista', 'ROLE_DRIVER');
      entrarComo('responsavel', 'ROLE_RESPONSIBLE');
      expect(avisos()).toEqual([]);
    });
  });

  it('"Esqueceu sua senha?" não envia o formulário de login', () => {
    fixture.componentRef.setInput('tipoUsuario', 'responsavel');
    fixture.detectChanges();
    botao('Esqueceu sua senha?').click();
    http.expectNone('/api/auth/login');
    expect(component.cpfInvalido).toBe(false);
    expect(component.mostrarForgotPassword).toBe(true);
  });
});
