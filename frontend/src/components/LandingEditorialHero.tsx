'use client'

import { useEffect, useRef } from 'react'

import Link from 'next/link'
import Image from 'next/image'


export default function LandingEditorialHero() {
  const silhouetteRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const layer = silhouetteRef.current

      if (!layer) return

      const nx = event.clientX / window.innerWidth - 0.5
      const ny = event.clientY / window.innerHeight - 0.5
      const tx = nx * -10
      const ty = ny * -8

      layer.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`
    }

    const onPointerLeave = () => {
      if (silhouetteRef.current) {
        silhouetteRef.current.style.transform = 'translate3d(0, 0, 0)'
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave)

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [])

  return (
    <section className='editorial-stage' id='home' aria-labelledby='hero-heading'>
      <div className='silhouette-layer' ref={silhouetteRef} aria-hidden='true'>
        <svg className='silhouette-svg' viewBox='0 0 1600 900' preserveAspectRatio='xMidYMid slice' xmlns='http://www.w3.org/2000/svg'>
          <defs>
            <filter id='blur-body-deep' x='-30%' y='-30%' width='160%' height='160%'>
              <feGaussianBlur stdDeviation='33' />
            </filter>
            <filter id='blur-arm-mid' x='-30%' y='-30%' width='160%' height='160%'>
              <feGaussianBlur stdDeviation='18' />
            </filter>
            <filter id='blur-hand-close' x='-30%' y='-30%' width='160%' height='160%'>
              <feGaussianBlur stdDeviation='10.2' />
            </filter>
            <filter id='blur-halo' x='-40%' y='-40%' width='180%' height='180%'>
              <feGaussianBlur stdDeviation='44' />
            </filter>
            <linearGradient id='bodySlateGrad' x1='15%' y1='0%' x2='25%' y2='100%'>
              <stop offset='0%' stopColor='#6b7480' stopOpacity='0.72' />
              <stop offset='50%' stopColor='#606975' stopOpacity='0.78' />
              <stop offset='100%' stopColor='#56606b' stopOpacity='0.86' />
            </linearGradient>
            <linearGradient id='armSlateGrad' x1='0%' y1='0%' x2='80%' y2='100%'>
              <stop offset='0%' stopColor='#48515c' stopOpacity='0.90' />
              <stop offset='55%' stopColor='#555f6b' stopOpacity='0.82' />
              <stop offset='100%' stopColor='#656f7b' stopOpacity='0.74' />
            </linearGradient>
          </defs>

          <g filter='url(#blur-halo)' opacity='0.28'>
            <ellipse cx='940' cy='520' rx='280' ry='260' fill='#ffffff' />
            <ellipse cx='715' cy='400' rx='135' ry='155' fill='#f7fafd' />
          </g>

          <g filter='url(#blur-body-deep)'>
            <path
              d='M 1018 228 C 1086 226, 1138 282, 1136 362 C 1134 434, 1098 492, 1054 516 C 1002 532, 948 498, 932 428 C 916 358, 944 230, 1018 228 Z'
              fill='#656e7a'
              opacity='0.76'
            />
            <path
              d='M 952 482 C 934 532, 886 554, 826 566 C 776 576, 756 618, 774 686 C 800 780, 828 864, 852 965 L 1312 965 C 1286 848, 1256 742, 1228 656 C 1204 584, 1158 548, 1098 532 C 1066 522, 1054 494, 1050 472 Z'
              fill='url(#bodySlateGrad)'
            />
          </g>

          <g filter='url(#blur-arm-mid)'>
            <path
              d='M 674 442 L 750 456 C 742 522, 738 566, 758 594 C 786 630, 850 618, 916 606 L 924 708 C 826 720, 718 712, 668 666 C 632 632, 636 566, 656 498 Z'
              fill='url(#armSlateGrad)'
            />
          </g>

          <g filter='url(#blur-hand-close)'>
            <path
              d='M 672 470 C 665 428, 658 392, 674 360 C 696 340, 744 342, 766 368 C 782 396, 772 440, 748 476 Z'
              fill='#48515c'
              opacity='0.92'
            />
            <path d='M 664 396 L 620 330 C 612 316, 626 302, 640 314 L 684 372 Z' fill='#4a535e' opacity='0.88' />
            <path d='M 684 372 L 658 278 C 654 260, 676 254, 684 270 L 708 360 Z' fill='#464f5a' opacity='0.91' />
            <path d='M 708 362 L 698 256 C 696 236, 720 234, 724 254 L 734 358 Z' fill='#444d58' opacity='0.93' />
            <path d='M 734 364 L 744 270 C 748 252, 770 256, 768 274 L 756 374 Z' fill='#47505b' opacity='0.91' />
            <path d='M 754 420 L 816 360 C 830 348, 844 364, 830 380 L 768 444 Z' fill='#48515c' opacity='0.90' />
          </g>
        </svg>
      </div>

      <div className='frost-sheen' aria-hidden='true' />

      <svg className='grain-svg' xmlns='http://www.w3.org/2000/svg' aria-hidden='true'>
        <filter id='frostedMicroGrain'>
          <feTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch' />
          <feColorMatrix type='saturate' values='0' />
        </filter>
        <rect width='100%' height='100%' filter='url(#frostedMicroGrain)' />
      </svg>

      <svg className='workflow-orbit' viewBox='0 0 1200 620' preserveAspectRatio='xMidYMid meet' fill='none' aria-hidden='true'>
        <defs>
          <radialGradient id='workflow-halo'>
            <stop stopColor='#a1b9e8' stopOpacity='.72' />
            <stop offset='1' stopColor='#b3c8ed' stopOpacity='0' />
          </radialGradient>
          <linearGradient id='workflow-lines' gradientUnits='userSpaceOnUse' x1='600' y1='60' x2='600' y2='590'>
            <stop stopColor='#778ba7' stopOpacity='.54' />
            <stop offset='.64' stopColor='#657c9c' stopOpacity='.52' />
            <stop offset='1' stopColor='#657c9c' stopOpacity='0' />
          </linearGradient>
        </defs>
        <ellipse cx='600' cy='370' rx='445' ry='240' fill='url(#workflow-halo)' />
        <g stroke='url(#workflow-lines)'>
          <path d='M40 450 Q600 -100 1160 450' />
          <path d='M600 60V565' />
          <path d='M100 560 Q303 299 600 370 Q897 299 1100 560' />
          <path d='M144 579 Q360 340 600 370 Q840 340 1056 579' />
          <path d='M204 590 Q396 397 600 370 Q804 397 996 590' />
          <path d='M310 594 C339 286 416 277 600 370 C784 277 861 286 890 594' />
          <path d='M530 581 C528 274 553 217 600 370 C647 217 672 274 670 581' />
          <path d='M365 581 600 370 835 581' />
        </g>
        <g stroke='currentColor' strokeWidth='1.5' strokeLinecap='round' strokeLinejoin='round'>
          <g fill='#f2f6fc' stroke='none'>
            <circle cx='322' cy='243' r='17' />
            <circle cx='464' cy='191' r='19' />
            <circle cx='600' cy='175' r='24' />
            <circle cx='736' cy='191' r='19' />
            <circle cx='878' cy='243' r='17' />
          </g>
          <path d='M314 243h4l3-6 4 12 3-6h3 M460 183h8v16h-8z M460 188h8 M460 193h5' />
          <path d='M600 164v22m-11-11h22' strokeWidth='2.5' />
          <path d='M728 197v-10m0 7h16v3m-13-6h4m2 0h5l2 3 M873 243l4 4 7-8' />
          <g fill='currentColor' stroke='none'>
            <circle cx='110' cy='386' r='3' />
            <circle cx='210' cy='308' r='5' />
            <circle cx='990' cy='308' r='5' />
            <circle cx='1090' cy='386' r='3' />
            <circle cx='600' cy='370' r='4' />
          </g>
        </g>
      </svg>

      <div className='content-layer'>
        <header className='top-bar'>
          <a className='brand-mark' href='#home' aria-label='TriageFlow — Trang chủ'>
            <Image className='brand-logo' src='/images/sidebar/logo-header.png' alt='' width={36} height={36} />
            <span className='brand-name'>TriageFlow</span>
          </a>

          <nav className='top-nav' aria-label='Điều hướng trang chủ'>
            <a href='#features'>Chức năng</a>
            <a href='#workflow'>Quy trình</a>
          </nav>

          <Link className='top-login' href='/dang-nhap'>
            Đăng nhập
          </Link>
        </header>

        <div className='editorial-body'>
          <div className='editorial-left'>
            <p className='hero-eyebrow'>NỀN TẢNG ĐIỀU PHỐI KHOA CẤP CỨU</p>
            <h1 className='hero-heading' id='hero-heading'>
              <span>Điều phối</span>
              <span>cấp cứu.</span>
            </h1>

            <div className='bottom-left-block'>
              <p className='bottom-left-desc'>
                Từ tiếp nhận, phân loại ESI đến theo dõi luồng bệnh nhân, mọi bước được kết nối trong một không gian làm việc thống nhất.
              </p>
              <Link className='editorial-cta' href='/dang-nhap'>
                <span>Truy cập hệ thống</span>
                <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'>
                  <path d='M6 18 18 6M7 6h11v11' />
                </svg>
              </Link>
            </div>
          </div>

          <div className='editorial-right'>
            <div className='metric-block'>
              <p className='metric-eyebrow'>PHÂN LOẠI ƯU TIÊN</p>
              <div className='metric-value'>ESI 1–5</div>
              <p className='metric-caption'>
                Năm mức độ ưu tiên giúp đội ngũ lâm sàng nhận diện và xử trí ca cấp cứu theo mức độ khẩn cấp.
              </p>
            </div>

          </div>
        </div>

      </div>
    </section>
  )
}
