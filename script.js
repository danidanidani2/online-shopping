(() => {
  /* ===== Helpers ===== */
  const qs  = (s, el=document) => el.querySelector(s);
  const qsa = (s, el=document) => [...el.querySelectorAll(s)];
  const money = (n)=> n.toLocaleString('es-ES',{style:'currency',currency:'EUR'});
  const clamp = (n,min,max)=> Math.max(min, Math.min(max, n));
  const isField = (el)=> !!el && /^(input|select|textarea)$/i.test(el.tagName);

  /* ===== Estado ===== */
  const state = {
    step: 0,
    steps: [
      { slug:'carrito',  label:'Carrito'  },
      { slug:'datos',    label:'Datos'    },
      { slug:'envio',    label:'Envío'    },
      { slug:'pago',     label:'Pago'     },
      { slug:'revision', label:'Revisión' },
    ],
    cart: [
      { id:'sku1', name:'Sudadera “Rey Dev”', qty:1, price:32.00 },
      { id:'sku2', name:'Pegatinas Frontend', qty:3, price:2.50 },
    ],
    customer: { name:'', email:'', phone:'' },
    shipping: { method:null, cost:0, eta:'' },
    payment:  { method:'card', card:'', cvv:'', name:'', exp:'' },
    coupon: null,
    taxRate: 0.21,
  };

  /* ===== Cálculos ===== */
  const compute = () => {
    const subtotal = state.cart.reduce((s,i)=> s + i.qty*i.price, 0);
    const ship = state.shipping.cost || 0;
    const discount = state.coupon ? subtotal*(state.coupon.discountPct/100) : 0;
    const base = Math.max(0, subtotal - discount) + ship;
    const vat = base*state.taxRate;
    return { subtotal, ship, discount, vat, total: base + vat };
  };

  /* ===== DOM fijos ===== */
  const stepList = qs('#stepList');
  const barFill  = qs('#barFill');
  const viewsHost= qs('#views');
  const nextBtn  = qs('#next');
  const prevBtn  = qs('#prev');

  /* ===== Stepper ===== */
  function renderStepper(){
    if (!stepList) return;
    stepList.innerHTML = state.steps.map((s,i)=>`
      <li class="step ${i<state.step?'step--done':i===state.step?'step--active':''}" data-step="${i}">
        <div class="step__dot">${i<state.step?'✓':i+1}</div>
        <div class="step__label">${s.label}</div>
      </li>
    `).join('');
    const pct = (state.step/(state.steps.length-1))*100;
    barFill && (barFill.style.width = pct+'%');
    qsa('.step', stepList).forEach(el=> el.addEventListener('click', ()=> {
      const idx = +el.dataset.step;
      if (idx<=state.step) { state.step = idx; renderAll(); }
    }));
  }

  /* ===== Views swap (anti “blanco”) ===== */
  let lastViewEl = null;
  function swapView(html){
    const host = viewsHost; if (!host) return;
    const currentH = lastViewEl ? lastViewEl.offsetHeight : Math.max(360, host.offsetHeight);
    if (currentH>0){ host.style.height=currentH+'px'; host.style.minHeight=currentH+'px'; }

    const next = document.createElement('div');
    next.className = 'view';
    next.innerHTML = html;

    const prev = lastViewEl;
    if (prev){
      prev.classList.add('exit');
      setTimeout(()=>{ prev.parentNode && prev.parentNode.removeChild(prev); }, 200);
    }
    host.appendChild(next);
    lastViewEl = next;

    requestAnimationFrame(()=>{
      const targetH = Math.max(360, next.offsetHeight);
      host.style.height=targetH+'px'; host.style.minHeight=targetH+'px';
      const onEnd = (ev)=>{ if (ev.target!==host) return; host.style.height=''; host.style.minHeight=''; host.removeEventListener('transitionend', onEnd); };
      host.addEventListener('transitionend', onEnd);
      setTimeout(onEnd, 500); // fallback
    });
  }

  /* ===== Vistas ===== */
  function viewCarrito(){
    const rows = state.cart.map((i,idx)=>`
      <li>
        <span>${i.name}</span>
        <div class="qty" data-idx="${idx}">
          <button type="button" data-op="-">−</button>
          <input class="input" value="${i.qty}">
          <button type="button" data-op="+">+</button>
        </div>
        <strong>${money(i.price*i.qty)}</strong>
      </li>
    `).join('');
    swapView(`
      <h2>Carrito</h2>
      <ul class="cart">${rows}</ul>
    `);
    qsa('.qty button').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const idx=+btn.parentElement.dataset.idx; const op=btn.dataset.op==='+'?1:-1;
        state.cart[idx].qty = clamp(state.cart[idx].qty+op,1,99); renderAll();
      });
    });
    qsa('.qty input').forEach(inp=>{
      inp.addEventListener('input', ()=>{ const idx=+inp.parentElement.dataset.idx; state.cart[idx].qty = clamp(parseInt(inp.value||'1',10),1,99); renderAll(); });
    });
  }

  function viewDatos(){
    const c = state.customer;
    swapView(`
      <h2>Datos</h2>
      <form class="form" id="fDatos">
        <label>Nombre<input class="input" name="name" value="${c.name||''}" placeholder="Tu nombre" required></label>
        <label>Email<input class="input" type="email" name="email" value="${c.email||''}" placeholder="tucorreo@dominio.com" required></label>
        <label>Teléfono<input class="input" name="phone" value="${c.phone||''}" placeholder="+34 600 000 000"></label>
      </form>
    `);
    const f = qs('#fDatos');
    f?.addEventListener('input', e=>{ state.customer[e.target.name]=e.target.value; });
  }

  function viewEnvio(){
    swapView(`
      <h2>Envío</h2>
      <fieldset class="box">
        <legend>Selecciona método</legend>
        <div class="ship-list">
          <label class="ship-row">
            <input class="radio" type="radio" name="ship" value="standard" ${state.shipping.method==='standard'?'checked':''}>
            <div><div><strong>Estándar</strong></div><div class="ship-meta">3–5 días</div><div class="ship-eta">Entrega: 3–5 días</div></div>
            <div class="ship-price">3,99 €</div>
          </label>
          <label class="ship-row">
            <input class="radio" type="radio" name="ship" value="express" ${state.shipping.method==='express'?'checked':''}>
            <div><div><strong>Express</strong></div><div class="ship-meta">24–48h</div><div class="ship-eta">Entrega: 24–48h</div></div>
            <div class="ship-price">7,99 €</div>
          </label>
          <label class="ship-row">
            <input class="radio" type="radio" name="ship" value="pickup" ${state.shipping.method==='pickup'?'checked':''}>
            <div><div><strong>Recogida</strong> <span class="badge">Gratis</span></div><div class="ship-meta">En tienda</div><div class="ship-eta">Entrega: Mismo día</div></div>
            <div class="ship-price">—</div>
          </label>
        </div>
      </fieldset>
    `);
    qsa('input[name="ship"]').forEach(r=> r.addEventListener('change',()=>{
      if (r.value==='standard') state.shipping={method:'standard',cost:3.99,eta:'3–5 días'};
      if (r.value==='express' ) state.shipping={method:'express', cost:7.99,eta:'24–48h'};
      if (r.value==='pickup'  ) state.shipping={method:'pickup',  cost:0,   eta:'Mismo día'};
      renderSummary();
    }));
  }

  /* ===== Pago (premium + flip + micro-glow) ===== */
  // helpers pago
  const detectBrand = (num)=> {
    const n=(num||'').replace(/\s/g,'');
    if(/^4\d{0,15}$/.test(n)) return 'VISA';
    if(/^5[1-5]\d{0,14}$/.test(n)) return 'MASTERCARD';
    if(/^3[47]\d{0,13}$/.test(n)) return 'AMEX';
    return 'CARD';
  };
  const luhnOk = (number)=>{
    const n=(number||'').replace(/\s/g,''); if(n.length<12) return false;
    let sum=0, alt=false; for(let i=n.length-1;i>=0;i--){ let d=+n[i]; if(alt){ d*=2; if(d>9) d-=9 } sum+=d; alt=!alt }
    return sum%10===0;
  };
  const formatCard = (v)=>{
    const brand=detectBrand(v||''); let s=(v||'').replace(/\D/g,'');
    if(brand==='AMEX') s=s.slice(0,15).replace(/^(\d{4})(\d{0,6})(\d{0,5}).*/,(_,a,b,c)=>[a,b,c].filter(Boolean).join(' '));
    else s=s.slice(0,16).replace(/(\d{4})(?=\d)/g,'$1 ').trim();
    return {value:s,brand};
  };
  const formatExpiry = (v)=>{ let s=(v||'').replace(/\D/g,'').slice(0,4); if(s.length>=3) s=s.slice(0,2)+'/'+s.slice(2); return s; };

  function viewPago(){
    const isCard = state.payment.method!=='paypal';
    const brand  = detectBrand(state.payment.card);

    swapView(`
      <h2>Pago</h2>
      <div class="pay-switch">
        <button class="chip ${isCard?'active':''}" data-pay="card">Tarjeta</button>
        <button class="chip ${!isCard?'active':''}" data-pay="paypal">PayPal</button>
      </div>

      <fieldset class="box">
        <legend>${isCard?'Tarjeta':'PayPal'}</legend>

        ${isCard ? `
        <div class="card">
          <div class="card__mock" id="cardMock">
            <div class="card__front">
              <div class="card__row">
                <span class="badge">DEV BANK</span>
                <span id="mockBrand">${brand}</span>
              </div>
              <div class="ccnum" id="mockNum">${state.payment.card||'•••• •••• •••• ••••'}</div>
              <div class="card__row">
                <span id="mockName">${(state.payment.name||'NOMBRE APELLIDO').toUpperCase()}</span>
                <span id="mockExp">${state.payment.exp||'MM/AA'}</span>
              </div>
              <span class="card__back-hint" id="mockCvv">${state.payment.cvv||'CVV'}</span>
            </div>
            <div class="card__back"></div>
          </div>

          <div class="card__fields">
            <label>Nº tarjeta
              <input id="inCard" class="input" inputmode="numeric" placeholder="1234 5678 9012 3456" value="${state.payment.card||''}">
              <span class="input-hint" id="hintCard"></span>
            </label>
            <label>Titular
              <input id="inName" class="input" placeholder="Nombre y apellidos" value="${state.payment.name||''}">
              <span class="input-hint"></span>
            </label>
            <label>Expiración
              <input id="inExp" class="input" inputmode="numeric" placeholder="MM/AA" value="${state.payment.exp||''}">
              <span class="input-hint" id="hintExp"></span>
            </label>
            <label>CVV
              <input id="inCvv" class="input" inputmode="numeric" placeholder="123" value="${state.payment.cvv||''}">
              <span class="input-hint" id="hintCvv"></span>
            </label>
          </div>
        </div>
        ` : `<p>Se abrirá una ventana segura de PayPal al confirmar.</p>`}
      </fieldset>
    `);

    // switch
    qsa('.pay-switch .chip').forEach(b=> b.addEventListener('click', ()=>{
      state.payment.method = b.dataset.pay;
      viewPago();
    }));

    if (!isCard) return;

    // refs
    const mock = qs('#cardMock');
    const mockNum = qs('#mockNum'), mockBrand=qs('#mockBrand'), mockName=qs('#mockName'), mockExp=qs('#mockExp'), mockCvv=qs('#mockCvv');
  

    const inCard = qs('#inCard'), inName=qs('#inName'), inExp=qs('#inExp'), inCvv=qs('#inCvv');
    const hintCard=qs('#hintCard'), hintExp=qs('#hintExp'), hintCvv=qs('#hintCvv');

    inCard.addEventListener('input', ()=>{
      const {value, brand} = formatCard(inCard.value);
      inCard.value = value; state.payment.card = value;
      mockNum.textContent = value || '•••• •••• •••• ••••';
      mockBrand.textContent = brand;
      const ok = luhnOk(value);
      inCard.classList.toggle('is-valid', ok);
      inCard.classList.toggle('is-invalid', value.length>=12 && !ok);
      hintCard.textContent = ok ? 'Número válido' : (value?'Revisa el número':'');
      if (ok && mock){ mock.classList.remove('valid-glow'); void mock.offsetWidth; mock.classList.add('valid-glow'); }
    });

    inName.addEventListener('input', ()=>{
      state.payment.name = inName.value;
      mockName.textContent = (inName.value||'NOMBRE APELLIDO').toUpperCase();
    });

    inExp.addEventListener('input', ()=>{
      inExp.value = formatExpiry(inExp.value);
      state.payment.exp = inExp.value;
      mockExp.textContent = inExp.value || 'MM/AA';
      let ok=false; const m=/^(\d{2})\/(\d{2})$/.exec(inExp.value);
      if(m){ const mm=+m[1], yy=+m[2]; if(mm>=1&&mm<=12){ const now=new Date(); const y=now.getFullYear()%100, mth=now.getMonth()+1; ok=(yy>y)||(yy===y&&mm>=mth); } }
      inExp.classList.toggle('is-valid', ok);
      inExp.classList.toggle('is-invalid', inExp.value.length===5 && !ok);
      hintExp.textContent = ok?'':(inExp.value?'Fecha inválida':'');
    });

    inCvv.addEventListener('focus', ()=> mock && mock.classList.add('flip'));
    inCvv.addEventListener('blur',  ()=> mock && mock.classList.remove('flip'));
    inCvv.addEventListener('input', ()=>{
      inCvv.value = inCvv.value.replace(/\D/g,'').slice(0,4);
      state.payment.cvv = inCvv.value;
      mockCvv.textContent = inCvv.value || 'CVV';
      const ok = inCvv.value.length>=3;
      inCvv.classList.toggle('is-valid', ok);
      inCvv.classList.toggle('is-invalid', inCvv.value && !ok);
      hintCvv.textContent = '';
    });
  }

  function viewRevision(){
    const { subtotal, ship, vat, total } = compute();
    swapView(`
      <h2>Revisión</h2>
      <ul>
        <li><b>Cliente:</b> ${state.customer.name||'—'} (${state.customer.email||'—'})</li>
        <li><b>Envío:</b> ${state.shipping.method||'—'} · ${state.shipping.eta||'—'}</li>
        <li><b>Pago:</b> ${state.payment.method==='paypal'?'PayPal':'Tarjeta'}</li>
      </ul>
      <p style="margin-top:10px"><b>Total:</b> ${money(total)}</p>
    `);
  }

  const VIEWS = [viewCarrito, viewDatos, viewEnvio, viewPago, viewRevision];

  /* ===== Summary lateral ===== */
  function renderSummary(){
    const cartEl = qs('#cart'); if(!cartEl) return;
    cartEl.innerHTML = state.cart.map(i=>`
      <li><span>${i.name}</span><strong>${money(i.qty*i.price)}</strong></li>
    `).join('');
    const {subtotal, ship, vat, total} = compute();
    qs('#subtotal').textContent = money(subtotal);
    qs('#shipping').textContent = ship?money(ship):'—';
    qs('#vat').textContent = money(vat);
    qs('#total').textContent = money(total);
  }

  /* ===== Validación por paso ===== */
  function isValid(){
    const slug = state.steps[state.step].slug;
    if (slug==='datos'){
      return !!state.customer.name && /.+@.+\..+/.test(state.customer.email||'');
    }
    if (slug==='envio'){ return !!state.shipping.method; }
    if (slug==='pago'){
      if (state.payment.method==='paypal') return true;
      const okNum = luhnOk(state.payment.card||'');
      const okExp = /^(\d{2})\/(\d{2})$/.test(state.payment.exp||'');
      const okCvv = (state.payment.cvv||'').length>=3;
      return okNum && okExp && okCvv;
    }
    return true;
  }

  function go(d){
    if (d>0 && !isValid()) return;
    state.step = clamp(state.step + d, 0, state.steps.length-1);
    renderAll();
  }

  /* ===== Eventos globales ===== */
  nextBtn?.addEventListener('click', ()=> go(1));
  prevBtn?.addEventListener('click', ()=> go(-1));
  document.addEventListener('keydown', (e)=>{ if(isField(e.target)) return; if(e.key==='ArrowRight') go(1); if(e.key==='ArrowLeft') go(-1); });

  /* ===== Render ===== */
  function renderAll(){
    renderStepper();
    VIEWS[state.step]();
    renderSummary();
    prevBtn && (prevBtn.disabled = state.step===0);
    nextBtn && (nextBtn.textContent = state.step===state.steps.length-1 ? 'Confirmar' : 'Siguiente');
  }

  renderAll();
})();
