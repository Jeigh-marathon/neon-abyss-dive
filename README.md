# NEON ABYSS: DIVE

レトロ・ドット絵 × サイバーパンク電脳空間を舞台にした、無限横スクロール・オートバトル・ローグライトスマホゲーム。

## 特徴
- **オートバトル・ラン**: 移動と通常攻撃は自動。スマホでのタップ操作に最適化した **回避（PHASE DASH）** と **アクティブスキル（EMP / OVERDRIVE）** で強敵を突破。
- **死亡で最初から＋恒久強化（メタプログレッション）**: 到達深度（Depth）と撃破数に応じて専用通貨 **BIT** を獲得。拠点ターミナルで基礎能力を恒久強化し、少しずつ限界深度を更新。
- **ラン中3択プロトコル**: 敵を倒してEXPが溜まると3択の強化カードが出現し、毎回異なるビルドを構築可能。
- **Android / iOS 両対応構成**: Vite + TypeScript + HTML5 Canvas に Capacitor を組み込み、Web/PWAだけでなくネイティブアプリ化にも対応。

## 開発コマンド
```bash
npm install
npm run dev
npm run build
```

## Android / iOS ネイティブ化手順（Capacitor）
Android Studio（Android）または Xcode（iOS / macOS）がある環境で以下を実行します。
```bash
npm install @capacitor/android @capacitor/ios
npm run build
npx cap add android
npx cap add ios
npx cap sync
npx cap open android
# または npx cap open ios
```
