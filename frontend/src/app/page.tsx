import Link from 'next/link'

import LandingEditorialHero from '@/components/LandingEditorialHero'
import LandingMotion from '@/components/LandingMotion'

export default function Home() {
  return (
    <>
      <LandingMotion />
      <div className='landing-exact'>
        <div className='page'>
          <LandingEditorialHero />

          <div className='wrap'>
            <main>
              <section className='features' id='features' aria-labelledby='features-heading'>
                <h2 id='features-heading' className='sr-only'>Chức năng TriageFlow</h2>
                <div className='cards'>
                  <article className='card' id='intake'>
                    <span className='feature-icon' aria-hidden='true'>
                      <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.75' strokeLinecap='round' strokeLinejoin='round'>
                        <rect x='5' y='4' width='14' height='17' rx='2' />
                        <rect x='9' y='2' width='6' height='4' rx='1' />
                        <path d='M9 11h.01M12 11h4M9 15h.01M12 15h4' />
                      </svg>
                    </span>
                    <h3>Tiếp nhận &amp; triage</h3>
                    <p>Ghi nhận thông tin bệnh nhân và sinh hiệu ngay khi tiếp nhận. Hồ sơ được lưu theo từng lượt khám để đội ngũ dễ tra cứu.</p>
                  </article>

                  <article className='card' id='ai-support'>
                    <span className='feature-icon' aria-hidden='true'>
                      <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.75' strokeLinecap='round' strokeLinejoin='round'>
                        <path d='M12 5a3 3 0 0 0-5.8-1A4 4 0 0 0 4 11a4 4 0 0 0 1 7 4 4 0 0 0 7 1m0-14a3 3 0 0 1 5.8-1A4 4 0 0 1 20 11a4 4 0 0 1-1 7 4 4 0 0 1-7 1V5M8 9c2 0 4 1 4 3m4-3c-2 0-4 1-4 3M8 17c2 0 4-1 4-3m4 3c-2 0-4-1-4-3' />
                      </svg>
                    </span>
                    <h3>AI hỗ trợ minh bạch</h3>
                    <p>Xem mức ESI do AI gợi ý, xác suất của từng mức và các yếu tố ảnh hưởng đến dự đoán qua giải thích SHAP.</p>
                  </article>

                  <article className='card' id='patient-flow'>
                    <span className='feature-icon' aria-hidden='true'>
                      <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.75' strokeLinecap='round' strokeLinejoin='round'>
                        <path d='M3 18v3M21 18v3M3 18h18v-5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2zM6 11V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4M12 5v6' />
                      </svg>
                    </span>
                    <h3>Luồng bệnh nhân ED</h3>
                    <p>Theo dõi hàng đợi, tình trạng giường và tiến trình của bệnh nhân từ lúc tiếp nhận đến khi rời khoa cấp cứu.</p>
                  </article>

                  <article className='card'>
                    <p>Nhân sự khoa cấp cứu có thể dùng tài khoản TriageFlow được cấp để vào không gian làm việc theo vai trò.</p>
                    <Link className='feature-login' href='/dang-nhap'>
                      <span className='feature-login-icon' aria-hidden='true'>
                        <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round' strokeLinejoin='round'>
                          <rect x='4' y='4' width='4' height='4' rx='1' /><rect x='10' y='4' width='4' height='4' rx='1' /><rect x='16' y='4' width='4' height='4' rx='1' />
                          <rect x='4' y='10' width='4' height='4' rx='1' /><rect x='10' y='10' width='4' height='4' rx='1' /><rect x='16' y='10' width='4' height='4' rx='1' />
                          <rect x='4' y='16' width='4' height='4' rx='1' /><rect x='10' y='16' width='4' height='4' rx='1' /><rect x='16' y='16' width='4' height='4' rx='1' />
                        </svg>
                      </span>
                      <span>Đăng nhập</span>
                    </Link>
                  </article>
                </div>
              </section>

              <section className='care-story' aria-labelledby='care-story-title'>
                <div className='care-story-copy'>
                  <p className='care-story-kicker'>MỘT QUY TRÌNH LIỀN MẠCH</p>
                  <h2 id='care-story-title'><span className='care-title-muted'>Mỗi lượt cấp cứu</span><br />được kết nối rõ ràng.</h2>
                  <p className='care-story-description'>Từ thông tin ban đầu đến đánh giá ưu tiên và điều phối giường, đội ngũ theo dõi tiến trình trên cùng một hồ sơ.</p>
                  <Link className='care-story-link' href='/dang-nhap'>Khám phá không gian làm việc <span aria-hidden='true'>↗</span></Link>
                </div>
                <div className='care-flow-visual' aria-label='Quy trình gồm tiếp nhận, đánh giá ESI và điều phối'>
                  <div className='care-flow-orbit care-flow-orbit-one' />
                  <div className='care-flow-orbit care-flow-orbit-two' />
                  <div className='care-flow-center'><span>ED</span><small>FLOW</small></div>
                  <div className='care-flow-node care-flow-node-intake'><span>01</span><strong>Tiếp nhận</strong></div>
                  <div className='care-flow-node care-flow-node-esi'><span>02</span><strong>Đánh giá ESI</strong></div>
                  <div className='care-flow-node care-flow-node-bed'><span>03</span><strong>Điều phối</strong></div>
                  <div className='care-flow-caption'>Một hồ sơ · Một luồng theo dõi</div>
                </div>
                <div className='care-story-bottom'>
                  <h3>Theo dõi từng bước,<br /><span>điều phối tự tin hơn.</span></h3>
                  <p>Tập trung thông tin cần thiết để đội ngũ nắm tiến trình và phối hợp trong mỗi ca cấp cứu.</p>
                </div>
              </section>

              <section className='value-section' id='benefits' aria-labelledby='value-heading'>
                <div className='value-heading'>
                  <p className='section-kicker'>GIÁ TRỊ TRONG MỖI CA TRỰC</p>
                  <h2 id='value-heading'>Rõ thông tin hơn.<br /><span>Phối hợp chủ động hơn.</span></h2>
                  <p>Mọi bước trong quy trình cấp cứu được kết nối trong cùng một không gian làm việc.</p>
                </div>
                <div className='value-grid'>
                  <article className='value-item'>
                    <span className='value-index'>01 / HỒ SƠ</span>
                    <h3>Thông tin tập trung</h3>
                    <p>Thông tin tiếp nhận, sinh hiệu và diễn tiến được lưu theo từng lượt khám để đội ngũ tiện theo dõi.</p>
                  </article>
                  <article className='value-item'>
                    <span className='value-index'>02 / HỖ TRỢ</span>
                    <h3>Gợi ý ESI dễ theo dõi</h3>
                    <p>Tham khảo mức ưu tiên do AI gợi ý cùng xác suất và các yếu tố ảnh hưởng đến kết quả.</p>
                  </article>
                  <article className='value-item'>
                    <span className='value-index'>03 / ĐIỀU PHỐI</span>
                    <h3>Nắm rõ luồng bệnh nhân</h3>
                    <p>Theo dõi hàng đợi, tình trạng giường và tiến trình xử trí trên một luồng thống nhất.</p>
                  </article>
                </div>
              </section>

              <section className='faq-section' id='faq' aria-labelledby='faq-heading'>
                <div className='faq-intro'>
                  <p className='section-kicker'>GIẢI ĐÁP</p>
                  <h2 id='faq-heading'>Câu hỏi<br /><span>thường gặp.</span></h2>
                  <p>Thông tin nhanh về cách TriageFlow hỗ trợ quy trình tại khoa cấp cứu.</p>
                </div>
                <div className='faq-list'>
                  <details className='faq-item'>
                    <summary>TriageFlow hỗ trợ những bước nào?</summary>
                    <p>Hệ thống hỗ trợ tiếp nhận thông tin, tham khảo phân loại ESI và theo dõi luồng bệnh nhân trong khoa cấp cứu.</p>
                  </details>
                  <details className='faq-item'>
                    <summary>Kết quả ESI từ AI được sử dụng như thế nào?</summary>
                    <p>AI cung cấp gợi ý, xác suất và yếu tố ảnh hưởng để nhân viên y tế tham khảo trong quá trình đánh giá.</p>
                  </details>
                  <details className='faq-item'>
                    <summary>Ai có thể đăng nhập vào hệ thống?</summary>
                    <p>Nhân sự được cấp tài khoản có thể đăng nhập và sử dụng các chức năng phù hợp với vai trò được phân quyền.</p>
                  </details>
                  <details className='faq-item'>
                    <summary>Tôi bắt đầu sử dụng TriageFlow ở đâu?</summary>
                    <p>Chọn “Đăng nhập” để vào không gian làm việc bằng tài khoản nhân sự được cấp.</p>
                  </details>
                </div>
              </section>

              <section className='closing' id='workflow' aria-labelledby='closing-heading'>
                <div className='closing-banner'>
                  <div className='closing-copy'>
                    <h2 id='closing-heading'>
                      Sẵn sàng cho
                      <br />
                      mỗi lượt cấp cứu.
                    </h2>
                    <p>Một không gian làm việc thống nhất cho đội ngũ cấp cứu.</p>
                    <Link className='hero-cta' href='/dang-nhap'>
                      <span className='cta-label'>Bắt đầu ca trực</span>
                      <span className='cta-arrow'>
                        <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'>
                          <path d='M6 18 18 6M7 6h11v11' />
                        </svg>
                      </span>
                    </Link>
                  </div>

                  <div className='closing-visual' aria-hidden='true'>
                    <div className='flow-panel'>
                      <div className='flow-panel-head'>
                        Quy trình cấp cứu <span>3 bước</span>
                      </div>
                      <div className='flow-item'>
                        <span className='flow-number'>01</span>
                        <strong>Tiếp nhận bệnh nhân</strong>
                        <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'>
                          <path d='m5 12 4 4L19 6' />
                        </svg>
                      </div>
                      <div className='flow-item'>
                        <span className='flow-number'>02</span>
                        <strong>Phân loại ESI</strong>
                        <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'>
                          <path d='M2 12h5l3-8 4 16 3-8h5' />
                        </svg>
                      </div>
                      <div className='flow-item'>
                        <span className='flow-number'>03</span>
                        <strong>Điều phối bệnh nhân</strong>
                        <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'>
                          <path d='M5 12h14m-6-6 6 6-6 6' />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </main>
          </div>

          <footer className='site-footer' aria-label='Cuối trang'>
            <div className='wrap'>
              <div className='footer-main'>
                <div className='footer-about'>
                  <a className='footer-brand' href='#home' aria-label='TriageFlow — Trang chủ'>
                    <img src='/images/sidebar/logo-header.png' alt='' />
                    TriageFlow
                  </a>
                  <p>Hệ thống hỗ trợ tiếp nhận, phân loại và điều phối bệnh nhân tại khoa cấp cứu.</p>
                </div>
                <div className='footer-column'>
                  <h3>Khám phá</h3>
                  <ul>
                    <li><a href='#home'>Trang chủ</a></li>
                    <li><a href='#workflow'>Quy trình</a></li>
                    <li><a href='#features'>Chức năng</a></li>
                  </ul>
                </div>
                <div className='footer-column'>
                  <h3>Chức năng</h3>
                  <ul>
                    <li><a href='#intake'>Tiếp nhận &amp; triage</a></li>
                    <li><a href='#ai-support'>AI hỗ trợ ESI</a></li>
                    <li><a href='#patient-flow'>Luồng bệnh nhân ED</a></li>
                  </ul>
                </div>
                <div className='footer-column'>
                  <h3>Hệ thống</h3>
                  <ul>
                    <li><Link href='/dang-nhap'>Đăng nhập</Link></li>
                    <li><a href='#workflow'>Bảng điều phối</a></li>
                  </ul>
                </div>
              </div>
              <div className='footer-bottom'>
                <span>TriageFlow © 2026 · Emergency Department</span>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </>
  )
}
