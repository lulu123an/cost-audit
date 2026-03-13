import { useState, useEffect, useCallback } from 'react'
import './App.css'

/*
  外贸报价核心公式说明：

  FOB成本 = (采购含税价 - 退税额) / 预期汇率 + 国内费用分摊/汇率
  退税额 = 采购含税价 × 退税率 / (1 + 增值税率)
  CIF价 = FOB + 外段运费分摊 + 外段保费分摊
  含佣CIF = CIF / (1 - 佣金率)
  含利润报价 = 含佣CIF / (1 - 利润率)
  反推利润率 = 1 - 含佣CIF / 客户美金价
*/

const VAT_RATE = 0.13

function App() {
  const [salesperson, setSalesperson] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [destinationPort, setDestinationPort] = useState('')

  const [bankRate, setBankRate] = useState(7.10)
  const [expectedRate, setExpectedRate] = useState(7.10)
  const [rateLoading, setRateLoading] = useState(false)
  const [rateDate, setRateDate] = useState('')

  const [productName, setProductName] = useState('')
  const [unit, setUnit] = useState('件')
  const [purchasePrice, setPurchasePrice] = useState(100)
  const [quantity, setQuantity] = useState(1000)
  const [taxRebateRate, setTaxRebateRate] = useState(13)

  const [overseasFreight, setOverseasFreight] = useState(0)
  const [overseasInsurance, setOverseasInsurance] = useState(0)
  const [commissionRate, setCommissionRate] = useState(0)
  const [domesticFreight, setDomesticFreight] = useState(0)
  const [miscFees, setMiscFees] = useState(0)
  const [bankCharges, setBankCharges] = useState(0)
  const [bankInterestRate, setBankInterestRate] = useState(0)

  const [profitMargin, setProfitMargin] = useState(10)

  const [calcMode, setCalcMode] = useState('forward')
  const [usdPriceInput, setUsdPriceInput] = useState('')

  // slider range configs
  const [priceMax, setPriceMax] = useState(1000)
  const [qtyMax, setQtyMax] = useState(10000)

  const fetchExchangeRate = useCallback(async () => {
    setRateLoading(true)
    try {
      const res = await fetch('https://api.exchangerate-api.com/v4/latest/USD')
      const data = await res.json()
      if (data?.rates?.CNY) {
        const rate = parseFloat(data.rates.CNY.toFixed(4))
        setBankRate(rate)
        setExpectedRate(rate)
        setRateDate(data.date || new Date().toLocaleDateString())
      }
    } catch {
      console.warn('汇率获取失败，使用默认值')
    } finally {
      setRateLoading(false)
    }
  }, [])

  useEffect(() => { fetchExchangeRate() }, [fetchExchangeRate])

  // auto-expand slider max
  useEffect(() => {
    if (purchasePrice >= priceMax * 0.9) setPriceMax(prev => prev * 2)
  }, [purchasePrice, priceMax])
  useEffect(() => {
    if (quantity >= qtyMax * 0.9) setQtyMax(prev => prev * 2)
  }, [quantity, qtyMax])

  // ===== Calculations =====
  const taxRebatePerUnit = purchasePrice * (taxRebateRate / 100) / (1 + VAT_RATE)
  const purchasePriceExclTax = purchasePrice / (1 + VAT_RATE)
  const netPurchaseCost = purchasePrice - taxRebatePerUnit

  const totalPurchaseValue = purchasePrice * quantity
  const bankInterest = totalPurchaseValue * (bankInterestRate / 100)

  const domesticPerUnit = quantity > 0 ? domesticFreight / quantity : 0
  const miscPerUnit = quantity > 0 ? miscFees / quantity : 0
  const bankChargesPerUnit = quantity > 0 ? bankCharges / quantity : 0
  const bankInterestPerUnit = quantity > 0 ? bankInterest / quantity : 0

  const fobCostUsd = expectedRate > 0
    ? (netPurchaseCost + domesticPerUnit + miscPerUnit + bankChargesPerUnit + bankInterestPerUnit) / expectedRate
    : 0

  const overseasFreightPerUnit = quantity > 0 ? overseasFreight / quantity : 0
  const overseasInsurancePerUnit = quantity > 0 ? overseasInsurance / quantity : 0

  const cifCostUsd = fobCostUsd + overseasFreightPerUnit + overseasInsurancePerUnit
  const cifWithCommission = commissionRate > 0 ? cifCostUsd / (1 - commissionRate / 100) : cifCostUsd

  const finalQuoteUsd = profitMargin < 100 ? cifWithCommission / (1 - profitMargin / 100) : 0
  const totalAmountRmb = purchasePrice * quantity
  const totalAmountUsd = finalQuoteUsd * quantity
  const grossMargin = finalQuoteUsd > 0 ? ((finalQuoteUsd - cifCostUsd) / finalQuoteUsd * 100) : 0

  const usdPriceNum = parseFloat(usdPriceInput) || 0
  const reverseProfitMargin = usdPriceNum > 0 ? ((1 - cifWithCommission / usdPriceNum) * 100) : 0
  const reverseGrossMargin = usdPriceNum > 0 ? ((usdPriceNum - cifCostUsd) / usdPriceNum * 100) : 0

  const fmt = (v, d = 2) => (typeof v === 'number' && isFinite(v)) ? v.toFixed(d) : '0.00'

  return (
    <div className="app">
      <header className="header">
        <h1>外贸报价系统</h1>
        <p className="subtitle">Trade Quotation System</p>
      </header>

      <div className="mode-switch">
        <button className={calcMode === 'forward' ? 'active' : ''} onClick={() => setCalcMode('forward')}>
          正推报价（采购价 → 美金报价）
        </button>
        <button className={calcMode === 'reverse' ? 'active' : ''} onClick={() => setCalcMode('reverse')}>
          反推利润（美金价 → 利润率）
        </button>
      </div>

      <div className="main-grid">
        <div className="input-section">
          {/* 基本信息 */}
          <div className="card">
            <h2>基本信息</h2>
            <div className="form-grid">
              <div className="form-item">
                <label>业务员</label>
                <input value={salesperson} onChange={e => setSalesperson(e.target.value)} placeholder="输入业务员姓名" />
              </div>
              <div className="form-item">
                <label>客户名称</label>
                <input value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="输入客户名称" />
              </div>
              <div className="form-item">
                <label>目的港</label>
                <input value={destinationPort} onChange={e => setDestinationPort(e.target.value)} placeholder="如 Los Angeles" />
              </div>
            </div>
          </div>

          {/* 汇率信息 */}
          <div className="card">
            <h2>汇率信息</h2>
            <div className="form-grid">
              <div className="form-item">
                <label>
                  银行USD买入价
                  <button className="refresh-btn" onClick={fetchExchangeRate} disabled={rateLoading}>
                    {rateLoading ? '⏳' : '🔄 刷新'}
                  </button>
                </label>
                <input type="number" step="0.0001" value={bankRate} onChange={e => setBankRate(parseFloat(e.target.value) || 0)} />
                {rateDate && <span className="hint">数据日期: {rateDate}</span>}
              </div>
              <div className="form-item">
                <label>预期汇率</label>
                <input type="number" step="0.0001" value={expectedRate} onChange={e => setExpectedRate(parseFloat(e.target.value) || 0)} />
                <span className="hint">用于计算报价的汇率</span>
              </div>
            </div>
          </div>

          {/* 产品信息 */}
          <div className="card">
            <h2>产品信息</h2>
            <div className="form-grid">
              <div className="form-item full-width">
                <label>产品名称</label>
                <input value={productName} onChange={e => setProductName(e.target.value)} placeholder="输入产品名称" />
              </div>
              <div className="form-item">
                <label>退税率 (%)</label>
                <input type="number" step="0.5" min="0" max="17" value={taxRebateRate} onChange={e => setTaxRebateRate(parseFloat(e.target.value) || 0)} />
              </div>
              <div className="form-item">
                <label>单位</label>
                <select value={unit} onChange={e => setUnit(e.target.value)}>
                  <option value="件">件 (PCS)</option>
                  <option value="套">套 (SET)</option>
                  <option value="千克">千克 (KG)</option>
                  <option value="吨">吨 (MT)</option>
                  <option value="米">米 (M)</option>
                  <option value="个">个 (EA)</option>
                  <option value="箱">箱 (CTN)</option>
                </select>
              </div>
            </div>

            {/* 采购单价滑动条 */}
            <div className="slider-group">
              <label>采购单价 (RMB): <strong className="highlight-val">¥{fmt(purchasePrice)}</strong></label>
              <div className="slider-row">
                <span className="slider-min">0</span>
                <input type="range" min="0.01" max={priceMax} step="0.01" value={purchasePrice}
                  onChange={e => setPurchasePrice(parseFloat(e.target.value))} />
                <span className="slider-max">¥{priceMax}</span>
                <input type="number" step="0.01" min="0.01" value={purchasePrice}
                  onChange={e => setPurchasePrice(parseFloat(e.target.value) || 0.01)} className="slider-input" />
              </div>
            </div>

            {/* 数量滑动条 */}
            <div className="slider-group">
              <label>数量 ({unit}): <strong className="highlight-val">{quantity.toLocaleString()}</strong></label>
              <div className="slider-row">
                <span className="slider-min">1</span>
                <input type="range" min="1" max={qtyMax} step="1" value={quantity}
                  onChange={e => setQuantity(parseInt(e.target.value))} />
                <span className="slider-max">{qtyMax.toLocaleString()}</span>
                <input type="number" step="1" min="1" value={quantity}
                  onChange={e => setQuantity(parseInt(e.target.value) || 1)} className="slider-input" />
              </div>
            </div>

            <div className="total-value">
              采购总值: <strong>¥{totalAmountRmb.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
            </div>
          </div>

          {/* 费用信息 */}
          <div className="card">
            <h2>费用信息</h2>
            <div className="form-grid cols-3">
              <div className="form-item">
                <label>外段运费 (USD)</label>
                <input type="number" step="0.01" value={overseasFreight} onChange={e => setOverseasFreight(parseFloat(e.target.value) || 0)} />
                <span className="hint">海运/空运费总额</span>
              </div>
              <div className="form-item">
                <label>外段保费 (USD)</label>
                <input type="number" step="0.01" value={overseasInsurance} onChange={e => setOverseasInsurance(parseFloat(e.target.value) || 0)} />
              </div>
              <div className="form-item">
                <label>佣金率 (%)</label>
                <input type="number" step="0.1" min="0" max="20" value={commissionRate} onChange={e => setCommissionRate(parseFloat(e.target.value) || 0)} />
              </div>
              <div className="form-item">
                <label>内段运费 (RMB)</label>
                <input type="number" step="0.01" value={domesticFreight} onChange={e => setDomesticFreight(parseFloat(e.target.value) || 0)} />
                <span className="hint">国内运输费总额</span>
              </div>
              <div className="form-item">
                <label>杂费 (RMB)</label>
                <input type="number" step="0.01" value={miscFees} onChange={e => setMiscFees(parseFloat(e.target.value) || 0)} />
                <span className="hint">报关、商检等</span>
              </div>
              <div className="form-item">
                <label>银行扣费 (RMB)</label>
                <input type="number" step="0.01" value={bankCharges} onChange={e => setBankCharges(parseFloat(e.target.value) || 0)} />
              </div>
              <div className="form-item">
                <label>银行利息率 (%)</label>
                <input type="number" step="0.1" min="0" value={bankInterestRate} onChange={e => setBankInterestRate(parseFloat(e.target.value) || 0)} />
                <span className="hint">基于采购总值计算</span>
              </div>
            </div>
          </div>

          {/* 利润/反推 */}
          <div className="card">
            <h2>{calcMode === 'forward' ? '利润设置' : '反推利润'}</h2>
            {calcMode === 'forward' ? (
              <div className="slider-group profit-slider-group">
                <label>期望利润率: <strong className="profit-value">{fmt(profitMargin)}%</strong></label>
                <div className="slider-row">
                  <span className="slider-min">0%</span>
                  <input type="range" min="0" max="50" step="0.5" value={profitMargin}
                    onChange={e => setProfitMargin(parseFloat(e.target.value))} className="profit-slider" />
                  <span className="slider-max">50%</span>
                  <input type="number" step="0.5" min="0" max="99" value={profitMargin}
                    onChange={e => setProfitMargin(parseFloat(e.target.value) || 0)} className="slider-input" />
                </div>
              </div>
            ) : (
              <div className="form-grid">
                <div className="form-item full-width">
                  <label>客户美金单价 (USD)</label>
                  <input type="number" step="0.01" value={usdPriceInput}
                    onChange={e => setUsdPriceInput(e.target.value)}
                    placeholder="输入客户给出的美金单价" className="big-input" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 右侧：结果区域 */}
        <div className="result-section">
          <div className="card result-card">
            <h2>报价结果</h2>
            {calcMode === 'forward' ? (
              <>
                <div className="result-highlight">
                  <span className="result-label">美金报价单价</span>
                  <span className="result-value">${fmt(finalQuoteUsd, 4)}</span>
                  <span className="result-unit">USD / {unit}</span>
                </div>
                <div className="result-highlight secondary">
                  <span className="result-label">报价总金额</span>
                  <span className="result-value">${fmt(totalAmountUsd, 2)}</span>
                  <span className="result-unit">USD ({quantity.toLocaleString()} {unit})</span>
                </div>
                <div className="result-row">
                  <span>毛利率</span>
                  <span className="tag">{fmt(grossMargin)}%</span>
                </div>
              </>
            ) : (
              <>
                <div className={`result-highlight ${reverseProfitMargin < 0 ? 'negative' : ''}`}>
                  <span className="result-label">反推利润率</span>
                  <span className="result-value">{fmt(reverseProfitMargin)}%</span>
                  {reverseProfitMargin < 0 && <span className="result-warn">亏损!</span>}
                </div>
                <div className={`result-highlight secondary ${reverseGrossMargin < 0 ? 'negative' : ''}`}>
                  <span className="result-label">反推毛利率</span>
                  <span className="result-value">{fmt(reverseGrossMargin)}%</span>
                </div>
                {usdPriceNum > 0 && (
                  <div className="result-highlight secondary">
                    <span className="result-label">订单总额</span>
                    <span className="result-value">${fmt(usdPriceNum * quantity, 2)}</span>
                    <span className="result-unit">USD</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 成本明细 */}
          <div className="card detail-card">
            <h2>成本明细</h2>
            <table className="detail-table">
              <tbody>
                <tr><td>采购含税单价</td><td>¥{fmt(purchasePrice)}</td></tr>
                <tr><td>采购不含税单价</td><td>¥{fmt(purchasePriceExclTax)}</td></tr>
                <tr><td>退税额 (每{unit})</td><td className="positive-text">¥{fmt(taxRebatePerUnit)}</td></tr>
                <tr className="highlight-row"><td>实际采购成本 (每{unit})</td><td>¥{fmt(netPurchaseCost)}</td></tr>
                <tr className="sep"><td colSpan="2"></td></tr>
                <tr><td>内段运费分摊</td><td>¥{fmt(domesticPerUnit)}</td></tr>
                <tr><td>杂费分摊</td><td>¥{fmt(miscPerUnit)}</td></tr>
                <tr><td>银行扣费分摊</td><td>¥{fmt(bankChargesPerUnit)}</td></tr>
                <tr><td>银行利息分摊</td><td>¥{fmt(bankInterestPerUnit)}</td></tr>
                <tr className="sep"><td colSpan="2"></td></tr>
                <tr className="highlight-row"><td>FOB成本单价</td><td>${fmt(fobCostUsd, 4)}</td></tr>
                <tr><td>外段运费分摊</td><td>${fmt(overseasFreightPerUnit, 4)}</td></tr>
                <tr><td>外段保费分摊</td><td>${fmt(overseasInsurancePerUnit, 4)}</td></tr>
                <tr className="highlight-row"><td>CIF成本单价</td><td>${fmt(cifCostUsd, 4)}</td></tr>
                {commissionRate > 0 && (
                  <tr><td>含佣CIF ({commissionRate}%)</td><td>${fmt(cifWithCommission, 4)}</td></tr>
                )}
                <tr className="sep"><td colSpan="2"></td></tr>
                {calcMode === 'forward' ? (
                  <tr className="total-row">
                    <td>最终报价 (利润 {fmt(profitMargin)}%)</td>
                    <td>${fmt(finalQuoteUsd, 4)}</td>
                  </tr>
                ) : usdPriceNum > 0 ? (
                  <>
                    <tr className="total-row"><td>客户报价</td><td>${fmt(usdPriceNum, 4)}</td></tr>
                    <tr><td>利润率</td><td className={reverseProfitMargin < 0 ? 'negative-text' : 'positive-text'}>{fmt(reverseProfitMargin)}%</td></tr>
                  </>
                ) : null}
              </tbody>
            </table>
          </div>

          {/* 汇率参考 */}
          <div className="card">
            <h2>汇率参考</h2>
            <table className="detail-table">
              <tbody>
                <tr><td>银行USD买入价</td><td>{fmt(bankRate, 4)}</td></tr>
                <tr><td>预期结算汇率</td><td>{fmt(expectedRate, 4)}</td></tr>
                <tr>
                  <td>汇率差异</td>
                  <td className={(bankRate - expectedRate) >= 0 ? 'positive-text' : 'negative-text'}>
                    {(bankRate - expectedRate) >= 0 ? '+' : ''}{fmt(bankRate - expectedRate, 4)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <footer className="footer">
        <p>外贸报价系统 &copy; {new Date().getFullYear()} | 仅供报价参考，实际成交以合同为准</p>
      </footer>
    </div>
  )
}

export default App
