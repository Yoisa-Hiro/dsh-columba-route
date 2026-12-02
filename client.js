/**
 * dsh-columba-route —— 科伦巴商会跑商面板（浏览器半端）
 * ============================================================================
 * 自注册脚本，不是 ESM：
 *
 *     window.__ModuleLoader__.load({ id: '<包名>', factory: (require) => ({ inject, apply }) })
 *
 * 面板挂在右侧 Sidebar 的一个 tab 里：
 *   · ctx.sidebarRightTabs.register(...)  声明 tab 类型 + 引导页入口
 *   · ctx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, Body)
 *
 * 数据走宿主半端注册的 /api/columba-route/prices（含 90 秒缓存），
 * 算法与 columba_monitor/monitor.py 同口径：实时买价、两道税、单件小数利润、按件装满货舱。
 * ============================================================================
 */
window.__ModuleLoader__.load({
  id: 'dsh-columba-route',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useCallback, useRef } = React

    const DATA = {"cities":["修格里城","铁盟哨站","七号自由港","澄明数据中心","阿妮塔战备工厂","阿妮塔能源研究所","荒原站","曼德矿场","淘金乐园","阿妮塔发射中心","海角城","云岫桥基地","汇流塔","远星大桥","岚心城","栖羽站","塔图站","黑月游乐城","贡露城","维蒂林场","武林源"],"products":[{"i":1,"n":"发动机","bp":{"修格里城":3363},"bl":{"修格里城":9}},{"i":2,"n":"弹丸加速装置","bp":{"修格里城":2147,"铁盟哨站":2147},"bl":{"修格里城":18,"铁盟哨站":18}},{"i":3,"n":"家电","bp":{"修格里城":1088},"bl":{"修格里城":21}},{"i":4,"n":"纯棉布料","bp":{"修格里城":825},"bl":{"修格里城":21}},{"i":5,"n":"汽配零件","bp":{"修格里城":720},"bl":{"修格里城":24}},{"i":6,"n":"红茶","bp":{"修格里城":688},"bl":{"修格里城":30}},{"i":7,"n":"高档餐具","bp":{"修格里城":368},"bl":{"修格里城":36}},{"i":8,"n":"沃德烤鸡","bp":{"修格里城":298},"bl":{"修格里城":39}},{"i":9,"n":"罐头","bp":{"修格里城":105},"bl":{"修格里城":45}},{"i":10,"n":"沃德山泉","bp":{"修格里城":50},"bl":{"修格里城":60}},{"i":14,"n":"防弹背心","bp":{"铁盟哨站":2847},"bl":{"铁盟哨站":10}},{"i":15,"n":"炮弹","bp":{"铁盟哨站":1710},"bl":{"铁盟哨站":15}},{"i":16,"n":"精钢","bp":{"铁盟哨站":1370},"bl":{"铁盟哨站":17}},{"i":17,"n":"塑胶炸药","bp":{"铁盟哨站":827},"bl":{"铁盟哨站":20}},{"i":18,"n":"子弹","bp":{"铁盟哨站":677},"bl":{"铁盟哨站":20}},{"i":19,"n":"汽油","bp":{"铁盟哨站":570},"bl":{"铁盟哨站":27}},{"i":20,"n":"靛红五月军用食品","bp":{"铁盟哨站":177},"bl":{"铁盟哨站":47}},{"i":21,"n":"桦石发财树","bp":{"七号自由港":4888},"bl":{"七号自由港":7}},{"i":22,"n":"石墨烯","bp":{"七号自由港":2304},"bl":{"七号自由港":7}},{"i":23,"n":"人工晶花","bp":{"七号自由港":1777},"bl":{"七号自由港":14}},{"i":24,"n":"电子配件","bp":{"七号自由港":1024},"bl":{"七号自由港":21}},{"i":25,"n":"航天纪念品","bp":{"七号自由港":777},"bl":{"七号自由港":28}},{"i":26,"n":"斑节虾","bp":{"七号自由港":588},"bl":{"七号自由港":35}},{"i":27,"n":"纯棉T恤","bp":{"七号自由港":499},"bl":{"七号自由港":35}},{"i":28,"n":"坚果","bp":{"七号自由港":210},"bl":{"七号自由港":42}},{"i":29,"n":"啤酒","bp":{"七号自由港":118},"bl":{"七号自由港":56}},{"i":30,"n":"海盐","bp":{"七号自由港":88},"bl":{"七号自由港":70}},{"i":31,"n":"游戏机","bp":{"澄明数据中心":3200},"bl":{"澄明数据中心":10}},{"i":32,"n":"银矿石","bp":{"澄明数据中心":2500},"bl":{"澄明数据中心":10}},{"i":33,"n":"花呢上衣","bp":{"澄明数据中心":1881},"bl":{"澄明数据中心":10}},{"i":34,"n":"扬声器","bp":{"澄明数据中心":960},"bl":{"澄明数据中心":20}},{"i":35,"n":"游戏卡带","bp":{"澄明数据中心":648},"bl":{"澄明数据中心":30}},{"i":36,"n":"录像带","bp":{"澄明数据中心":512},"bl":{"澄明数据中心":30}},{"i":37,"n":"荧光棒","bp":{"澄明数据中心":416},"bl":{"澄明数据中心":35}},{"i":38,"n":"火车玩具","bp":{"澄明数据中心":320},"bl":{"澄明数据中心":40}},{"i":39,"n":"录音带","bp":{"澄明数据中心":256},"bl":{"澄明数据中心":50}},{"i":43,"n":"火澄石","bp":{"阿妮塔战备工厂":7000},"bl":{"阿妮塔战备工厂":2}},{"i":44,"n":"负片炮弹","bp":{"阿妮塔战备工厂":4200},"bl":{"阿妮塔战备工厂":4}},{"i":45,"n":"阿妮塔202军用无人机","bp":{"阿妮塔战备工厂":3500},"bl":{"阿妮塔战备工厂":7}},{"i":46,"n":"抗污染防护服","bp":{"阿妮塔战备工厂":2800},"bl":{"阿妮塔战备工厂":11}},{"i":47,"n":"钛合金","bp":{"阿妮塔战备工厂":2520},"bl":{"阿妮塔战备工厂":11}},{"i":48,"n":"碳纤维","bp":{"阿妮塔战备工厂":1401},"bl":{"阿妮塔战备工厂":18}},{"i":49,"n":"形态共振瞄准器","bp":{"阿妮塔战备工厂":1050},"bl":{"阿妮塔战备工厂":18}},{"i":50,"n":"高导磁硅钢片","bp":{"阿妮塔战备工厂":840},"bl":{"阿妮塔战备工厂":29}},{"i":51,"n":"黄铜线圈","bp":{"阿妮塔战备工厂":700},"bl":{"阿妮塔战备工厂":47}},{"i":52,"n":"阿妮塔小型桦树发电机","bp":{"阿妮塔能源研究所":6912},"bl":{"阿妮塔能源研究所":1}},{"i":53,"n":"石墨烯电池","bp":{"阿妮塔能源研究所":3840},"bl":{"阿妮塔能源研究所":7}},{"i":54,"n":"阿妮塔101民用无人机","bp":{"阿妮塔能源研究所":1536},"bl":{"阿妮塔能源研究所":14}},{"i":55,"n":"家用太阳能电池组","bp":{"阿妮塔能源研究所":1152},"bl":{"阿妮塔能源研究所":21}},{"i":56,"n":"锂电池","bp":{"阿妮塔能源研究所":768},"bl":{"阿妮塔能源研究所":28}},{"i":57,"n":"无纺布","bp":{"阿妮塔能源研究所":551},"bl":{"阿妮塔能源研究所":30}},{"i":58,"n":"充电电池","bp":{"阿妮塔能源研究所":288},"bl":{"阿妮塔能源研究所":42}},{"i":60,"n":"琥珀","bp":{"荒原站":2240},"bl":{"荒原站":13}},{"i":61,"n":"孔雀石","bp":{"荒原站":1650},"bl":{"荒原站":17}},{"i":62,"n":"绿松石","bp":{"荒原站":1144},"bl":{"荒原站":19}},{"i":63,"n":"棉花","bp":{"荒原站":750},"bl":{"荒原站":23}},{"i":64,"n":"铅矿石","bp":{"荒原站":678},"bl":{"荒原站":29}},{"i":65,"n":"石墨","bp":{"荒原站":384},"bl":{"荒原站":37}},{"i":66,"n":"土豆","bp":{"荒原站":61},"bl":{"荒原站":53}},{"i":68,"n":"图形加速卡","bp":{"曼德矿场":3072},"bl":{"曼德矿场":12}},{"i":69,"n":"钛矿石","bp":{"曼德矿场":1620},"bl":{"曼德矿场":15}},{"i":70,"n":"铁轨用特种钢材","bp":{"曼德矿场":1080},"bl":{"曼德矿场":24}},{"i":71,"n":"曼德工具箱","bp":{"曼德矿场":880},"bl":{"曼德矿场":27}},{"i":72,"n":"黄铜","bp":{"曼德矿场":620},"bl":{"曼德矿场":30}},{"i":73,"n":"钢筋混凝土轨枕","bp":{"曼德矿场":540},"bl":{"曼德矿场":36}},{"i":74,"n":"建材","bp":{"曼德矿场":450},"bl":{"曼德矿场":30}},{"i":75,"n":"铁矿石","bp":{"曼德矿场":350,"淘金乐园":361},"bl":{"曼德矿场":36,"淘金乐园":36}},{"i":76,"n":"石材","bp":{"曼德矿场":180},"bl":{"曼德矿场":45}},{"i":77,"n":"砂石","bp":{"曼德矿场":30},"bl":{"曼德矿场":72}},{"i":78,"n":"沙金","bp":{"淘金乐园":2700},"bl":{"淘金乐园":11}},{"i":79,"n":"青金石","bp":{"淘金乐园":1920},"bl":{"淘金乐园":13}},{"i":80,"n":"玛瑙","bp":{"淘金乐园":1728},"bl":{"淘金乐园":17}},{"i":81,"n":"漆黑矿渣","bp":{"淘金乐园":555},"bl":{"淘金乐园":37}},{"i":82,"n":"牛仔裤","bp":{"淘金乐园":501},"bl":{"淘金乐园":10}},{"i":83,"n":"石英砂","bp":{"淘金乐园":233},"bl":{"淘金乐园":47}},{"i":86,"n":"航天半导体","bp":{"阿妮塔发射中心":7741},"bl":{"阿妮塔发射中心":3}},{"i":87,"n":"太阳电池阵","bp":{"阿妮塔发射中心":5291},"bl":{"阿妮塔发射中心":5}},{"i":88,"n":"蜂窝防热烧蚀材料","bp":{"阿妮塔发射中心":3741},"bl":{"阿妮塔发射中心":8}},{"i":89,"n":"高导热陶瓷","bp":{"阿妮塔发射中心":1631},"bl":{"阿妮塔发射中心":13}},{"i":90,"n":"镍基高温合金","bp":{"阿妮塔发射中心":1421},"bl":{"阿妮塔发射中心":21}},{"i":91,"n":"液氧甲烷燃料","bp":{"阿妮塔发射中心":841},"bl":{"阿妮塔发射中心":21}},{"i":92,"n":"无刷电机","bp":{"阿妮塔发射中心":741},"bl":{"阿妮塔发射中心":34}},{"i":93,"n":"火箭拼装玩具","bp":{"阿妮塔发射中心":561},"bl":{"阿妮塔发射中心":55}},{"i":94,"n":"珍珠","bp":{"海角城":4000},"bl":{"海角城":8}},{"i":95,"n":"蕾丝连衣裙","bp":{"海角城":2295},"bl":{"海角城":8}},{"i":96,"n":"单晶硅","bp":{"海角城":1600},"bl":{"海角城":16}},{"i":97,"n":"大龙虾","bp":{"海角城":1000},"bl":{"海角城":24}},{"i":98,"n":"学会书籍","bp":{"海角城":600},"bl":{"海角城":32}},{"i":99,"n":"行李箱包","bp":{"海角城":480},"bl":{"海角城":32}},{"i":100,"n":"户外用品","bp":{"海角城":360},"bl":{"海角城":32}},{"i":101,"n":"带鱼","bp":{"海角城":240},"bl":{"海角城":48}},{"i":102,"n":"鱿鱼","bp":{"海角城":200},"bl":{"海角城":48}},{"i":103,"n":"海角辣椒","bp":{"海角城":80},"bl":{"海角城":48}},{"i":106,"n":"法兰绒","bp":{"云岫桥基地":1386},"bl":{"云岫桥基地":20}},{"i":107,"n":"亚麻","bp":{"云岫桥基地":850},"bl":{"云岫桥基地":28}},{"i":108,"n":"缝纫工具包","bp":{"云岫桥基地":701},"bl":{"云岫桥基地":32}},{"i":109,"n":"尼龙","bp":{"云岫桥基地":601},"bl":{"云岫桥基地":36}},{"i":110,"n":"绣线","bp":{"云岫桥基地":401},"bl":{"云岫桥基地":40}},{"i":111,"n":"牛仔布","bp":{"云岫桥基地":301},"bl":{"云岫桥基地":40}},{"i":112,"n":"绵羊","bp":{"云岫桥基地":297},"bl":{"云岫桥基地":40}},{"i":113,"n":"涤纶","bp":{"云岫桥基地":201},"bl":{"云岫桥基地":44}},{"i":114,"n":"鸭","bp":{"云岫桥基地":123,"栖羽站":99},"bl":{"云岫桥基地":45,"栖羽站":45}},{"i":115,"n":"肥皂","bp":{"云岫桥基地":62},"bl":{"云岫桥基地":56}},{"i":145,"n":"鱼肝油","bp":{"汇流塔":2680},"bl":{"汇流塔":8}},{"i":146,"n":"学会纪念品","bp":{"汇流塔":2000},"bl":{"汇流塔":12}},{"i":147,"n":"帝王蟹","bp":{"汇流塔":1280},"bl":{"汇流塔":16}},{"i":148,"n":"芳纶纤维","bp":{"汇流塔":1201},"bl":{"汇流塔":20}},{"i":149,"n":"水银","bp":{"汇流塔":964},"bl":{"汇流塔":20}},{"i":150,"n":"香薰蜡烛","bp":{"汇流塔":864},"bl":{"汇流塔":24}},{"i":151,"n":"山羊","bp":{"汇流塔":400},"bl":{"汇流塔":32}},{"i":152,"n":"马鲛鱼","bp":{"汇流塔":264},"bl":{"汇流塔":40}},{"i":153,"n":"贻贝","bp":{"汇流塔":128},"bl":{"汇流塔":48}},{"i":155,"n":"碳纤维索","bp":{"远星大桥":2101},"bl":{"远星大桥":16}},{"i":156,"n":"复合钢索","bp":{"远星大桥":1440},"bl":{"远星大桥":20}},{"i":157,"n":"玄武岩纤维","bp":{"远星大桥":1101},"bl":{"远星大桥":24}},{"i":158,"n":"象拔蚌","bp":{"远星大桥":896},"bl":{"远星大桥":16}},{"i":159,"n":"索具","bp":{"远星大桥":770},"bl":{"远星大桥":24}},{"i":160,"n":"陨铁矿","bp":{"远星大桥":560},"bl":{"远星大桥":32}},{"i":161,"n":"玄武岩","bp":{"远星大桥":367},"bl":{"远星大桥":40}},{"i":162,"n":"竹荚鱼","bp":{"远星大桥":328},"bl":{"远星大桥":32}},{"i":163,"n":"扇贝","bp":{"远星大桥":168},"bl":{"远星大桥":48}},{"i":164,"n":"水泥","bp":{"远星大桥":56},"bl":{"远星大桥":56}},{"i":165,"n":"岚心锦服","bp":{"岚心城":5445},"bl":{"岚心城":3}},{"i":166,"n":"黑毛牛排","bp":{"岚心城":3333},"bl":{"岚心城":6}},{"i":167,"n":"金箔酒","bp":{"岚心城":2333},"bl":{"岚心城":15}},{"i":168,"n":"刀具","bp":{"岚心城":1873},"bl":{"岚心城":18}},{"i":169,"n":"随身听","bp":{"岚心城":1193},"bl":{"岚心城":21}},{"i":170,"n":"折扇","bp":{"岚心城":733},"bl":{"岚心城":27}},{"i":171,"n":"画材","bp":{"岚心城":563},"bl":{"岚心城":36}},{"i":172,"n":"纳豆","bp":{"岚心城":163},"bl":{"岚心城":45}},{"i":173,"n":"杯面","bp":{"岚心城":53},"bl":{"岚心城":60}},{"i":175,"n":"碳钢匕首","bp":{"栖羽站":1573},"bl":{"栖羽站":18}},{"i":176,"n":"鹅绒被","bp":{"栖羽站":1188},"bl":{"栖羽站":21}},{"i":177,"n":"羽绒睡袋","bp":{"栖羽站":891},"bl":{"栖羽站":24}},{"i":178,"n":"鹅绒","bp":{"栖羽站":792},"bl":{"栖羽站":24}},{"i":179,"n":"牛","bp":{"栖羽站":513},"bl":{"栖羽站":27}},{"i":180,"n":"羽绒","bp":{"栖羽站":495},"bl":{"栖羽站":30}},{"i":181,"n":"鹅","bp":{"栖羽站":198},"bl":{"栖羽站":36}},{"i":182,"n":"全合成基础油","bp":{"塔图站":5188},"bl":{"塔图站":5}},{"i":183,"n":"石油","bp":{"塔图站":1518},"bl":{"塔图站":20}},{"i":184,"n":"石蜡","bp":{"塔图站":616},"bl":{"塔图站":20}},{"i":185,"n":"硅矿石","bp":{"塔图站":420},"bl":{"塔图站":32}},{"i":186,"n":"黄铁矿","bp":{"塔图站":315},"bl":{"塔图站":40}},{"i":187,"n":"石灰岩","bp":{"塔图站":140},"bl":{"塔图站":48}},{"i":188,"n":"限定公仔","bp":{"黑月游乐城":2121},"bl":{"黑月游乐城":9}},{"i":189,"n":"游乐城主题配饰","bp":{"黑月游乐城":1414},"bl":{"黑月游乐城":12}},{"i":190,"n":"限定典藏游戏卡带","bp":{"黑月游乐城":1295},"bl":{"黑月游乐城":15}},{"i":191,"n":"游乐城纪念唱片","bp":{"黑月游乐城":735},"bl":{"黑月游乐城":18}},{"i":192,"n":"纪念卫衣","bp":{"黑月游乐城":630},"bl":{"黑月游乐城":24}},{"i":193,"n":"城堡摆件","bp":{"黑月游乐城":574},"bl":{"黑月游乐城":30}},{"i":194,"n":"毛绒玩具","bp":{"黑月游乐城":441},"bl":{"黑月游乐城":36}},{"i":195,"n":"游乐城纪念徽章","bp":{"黑月游乐城":231},"bl":{"黑月游乐城":42}},{"i":196,"n":"游乐城纪念文具","bp":{"黑月游乐城":161},"bl":{"黑月游乐城":54}},{"i":197,"n":"鱼子酱","bp":{"贡露城":3780},"bl":{"贡露城":6}},{"i":198,"n":"高端护肤品","bp":{"贡露城":2980},"bl":{"贡露城":9}},{"i":199,"n":"火腿","bp":{"贡露城":1680},"bl":{"贡露城":12}},{"i":200,"n":"轻奢女装","bp":{"贡露城":1350},"bl":{"贡露城":15}},{"i":201,"n":"香水","bp":{"贡露城":1180},"bl":{"贡露城":18}},{"i":202,"n":"水晶工艺品","bp":{"贡露城":800},"bl":{"贡露城":21}},{"i":203,"n":"白兰地","bp":{"贡露城":780},"bl":{"贡露城":24}},{"i":204,"n":"化妆品","bp":{"贡露城":710},"bl":{"贡露城":24}},{"i":205,"n":"橄榄油","bp":{"贡露城":280},"bl":{"贡露城":45}},{"i":206,"n":"日化用品","bp":{"贡露城":170},"bl":{"贡露城":54}},{"i":208,"n":"黑胡桃木座钟","bp":{"维蒂林场":3375},"bl":{"维蒂林场":8}},{"i":209,"n":"高山云杉","bp":{"维蒂林场":2175},"bl":{"维蒂林场":12}},{"i":210,"n":"精钢伐木斧","bp":{"维蒂林场":1775},"bl":{"维蒂林场":16}},{"i":211,"n":"胡桃木","bp":{"维蒂林场":1475},"bl":{"维蒂林场":16}},{"i":212,"n":"烟熏橡木","bp":{"维蒂林场":1275},"bl":{"维蒂林场":16}},{"i":213,"n":"白蜡木","bp":{"维蒂林场":1075},"bl":{"维蒂林场":20}},{"i":214,"n":"精密木构件","bp":{"维蒂林场":975},"bl":{"维蒂林场":24}},{"i":215,"n":"树脂","bp":{"维蒂林场":842,"栖羽站":624},"bl":{"维蒂林场":24,"栖羽站":24}},{"i":216,"n":"优质松木","bp":{"维蒂林场":775},"bl":{"维蒂林场":28}},{"i":217,"n":"树脂复合木板","bp":{"维蒂林场":675},"bl":{"维蒂林场":1}},{"i":218,"n":"松香","bp":{"维蒂林场":375},"bl":{"维蒂林场":36}},{"i":219,"n":"明前龙井","bp":{"武林源":7571},"bl":{"武林源":3}},{"i":220,"n":"家用机器人","bp":{"武林源":5571},"bl":{"武林源":3}},{"i":221,"n":"龙井茶","bp":{"武林源":3571},"bl":{"武林源":9}},{"i":222,"n":"武林丝绸","bp":{"武林源":2871},"bl":{"武林源":12}},{"i":223,"n":"羽纸扇","bp":{"武林源":1571},"bl":{"武林源":18}},{"i":224,"n":"临安山核桃","bp":{"武林源":1071},"bl":{"武林源":21}},{"i":225,"n":"西湖醋鱼","bp":{"武林源":771},"bl":{"武林源":27}},{"i":226,"n":"西湖藕粉","bp":{"武林源":571},"bl":{"武林源":30}},{"i":227,"n":"叫化童鸡","bp":{"武林源":471},"bl":{"武林源":36}},{"i":228,"n":"杭白菊","bp":{"武林源":371},"bl":{"武林源":45}},{"i":229,"n":"笋干","bp":{"武林源":271},"bl":{"武林源":54}}],"fatigue":{"修格里城|铁盟哨站":24,"修格里城|七号自由港":27,"修格里城|澄明数据中心":24,"修格里城|阿妮塔战备工厂":24,"修格里城|阿妮塔能源研究所":32,"修格里城|荒原站":24,"修格里城|曼德矿场":24,"修格里城|淘金乐园":27,"修格里城|阿妮塔发射中心":37,"修格里城|海角城":41,"修格里城|云岫桥基地":28,"修格里城|汇流塔":45,"修格里城|远星大桥":42,"修格里城|岚心城":49,"修格里城|栖羽站":43,"修格里城|塔图站":39,"修格里城|黑月游乐城":29,"修格里城|贡露城":37,"修格里城|维蒂林场":31,"修格里城|武林源":60,"铁盟哨站|七号自由港":31,"铁盟哨站|澄明数据中心":24,"铁盟哨站|阿妮塔战备工厂":27,"铁盟哨站|阿妮塔能源研究所":35,"铁盟哨站|荒原站":24,"铁盟哨站|曼德矿场":24,"铁盟哨站|淘金乐园":24,"铁盟哨站|阿妮塔发射中心":40,"铁盟哨站|海角城":45,"铁盟哨站|云岫桥基地":25,"铁盟哨站|汇流塔":48,"铁盟哨站|远星大桥":45,"铁盟哨站|岚心城":46,"铁盟哨站|栖羽站":40,"铁盟哨站|塔图站":36,"铁盟哨站|黑月游乐城":32,"铁盟哨站|贡露城":34,"铁盟哨站|维蒂林场":27,"铁盟哨站|武林源":63,"七号自由港|澄明数据中心":25,"七号自由港|阿妮塔战备工厂":24,"七号自由港|阿妮塔能源研究所":24,"七号自由港|荒原站":34,"七号自由港|曼德矿场":35,"七号自由港|淘金乐园":40,"七号自由港|阿妮塔发射中心":28,"七号自由港|海角城":32,"七号自由港|云岫桥基地":41,"七号自由港|汇流塔":36,"七号自由港|远星大桥":33,"七号自由港|岚心城":62,"七号自由港|栖羽站":56,"七号自由港|塔图站":52,"七号自由港|黑月游乐城":35,"七号自由港|贡露城":50,"七号自由港|维蒂林场":43,"七号自由港|武林源":66,"澄明数据中心|阿妮塔战备工厂":24,"澄明数据中心|阿妮塔能源研究所":29,"澄明数据中心|荒原站":27,"澄明数据中心|曼德矿场":28,"澄明数据中心|淘金乐园":33,"澄明数据中心|阿妮塔发射中心":34,"澄明数据中心|海角城":39,"澄明数据中心|云岫桥基地":34,"澄明数据中心|汇流塔":42,"澄明数据中心|远星大桥":39,"澄明数据中心|岚心城":55,"澄明数据中心|栖羽站":49,"澄明数据中心|塔图站":44,"澄明数据中心|黑月游乐城":25,"澄明数据中心|贡露城":43,"澄明数据中心|维蒂林场":36,"澄明数据中心|武林源":56,"阿妮塔战备工厂|阿妮塔能源研究所":24,"阿妮塔战备工厂|荒原站":31,"阿妮塔战备工厂|曼德矿场":32,"阿妮塔战备工厂|淘金乐园":37,"阿妮塔战备工厂|阿妮塔发射中心":27,"阿妮塔战备工厂|海角城":32,"阿妮塔战备工厂|云岫桥基地":38,"阿妮塔战备工厂|汇流塔":35,"阿妮塔战备工厂|远星大桥":32,"阿妮塔战备工厂|岚心城":59,"阿妮塔战备工厂|栖羽站":53,"阿妮塔战备工厂|塔图站":48,"阿妮塔战备工厂|黑月游乐城":31,"阿妮塔战备工厂|贡露城":47,"阿妮塔战备工厂|维蒂林场":40,"阿妮塔战备工厂|武林源":63,"阿妮塔能源研究所|荒原站":39,"阿妮塔能源研究所|曼德矿场":40,"阿妮塔能源研究所|淘金乐园":45,"阿妮塔能源研究所|阿妮塔发射中心":24,"阿妮塔能源研究所|海角城":24,"阿妮塔能源研究所|云岫桥基地":46,"阿妮塔能源研究所|汇流塔":28,"阿妮塔能源研究所|远星大桥":25,"阿妮塔能源研究所|岚心城":66,"阿妮塔能源研究所|栖羽站":60,"阿妮塔能源研究所|塔图站":56,"阿妮塔能源研究所|黑月游乐城":39,"阿妮塔能源研究所|贡露城":54,"阿妮塔能源研究所|维蒂林场":48,"阿妮塔能源研究所|武林源":70,"荒原站|曼德矿场":24,"荒原站|淘金乐园":25,"荒原站|阿妮塔发射中心":44,"荒原站|海角城":48,"荒原站|云岫桥基地":24,"荒原站|汇流塔":52,"荒原站|远星大桥":49,"荒原站|岚心城":42,"荒原站|栖羽站":36,"荒原站|塔图站":36,"荒原站|黑月游乐城":36,"荒原站|贡露城":35,"荒原站|维蒂林场":28,"荒原站|武林源":67,"曼德矿场|淘金乐园":24,"曼德矿场|阿妮塔发射中心":45,"曼德矿场|海角城":49,"曼德矿场|云岫桥基地":27,"曼德矿场|汇流塔":53,"曼德矿场|远星大桥":50,"曼德矿场|岚心城":47,"曼德矿场|栖羽站":41,"曼德矿场|塔图站":31,"曼德矿场|黑月游乐城":36,"曼德矿场|贡露城":29,"曼德矿场|维蒂林场":24,"曼德矿场|武林源":68,"淘金乐园|阿妮塔发射中心":50,"淘金乐园|海角城":54,"淘金乐园|云岫桥基地":32,"淘金乐园|汇流塔":58,"淘金乐园|远星大桥":55,"淘金乐园|岚心城":52,"淘金乐园|栖羽站":46,"淘金乐园|塔图站":26,"淘金乐园|黑月游乐城":41,"淘金乐园|贡露城":27,"淘金乐园|维蒂林场":24,"淘金乐园|武林源":73,"阿妮塔发射中心|海角城":32,"阿妮塔发射中心|云岫桥基地":51,"阿妮塔发射中心|汇流塔":36,"阿妮塔发射中心|远星大桥":33,"阿妮塔发射中心|岚心城":71,"阿妮塔发射中心|栖羽站":65,"阿妮塔发射中心|塔图站":61,"阿妮塔发射中心|黑月游乐城":44,"阿妮塔发射中心|贡露城":60,"阿妮塔发射中心|维蒂林场":53,"阿妮塔发射中心|武林源":76,"海角城|云岫桥基地":55,"海角城|汇流塔":24,"海角城|远星大桥":25,"海角城|岚心城":76,"海角城|栖羽站":70,"海角城|塔图站":66,"海角城|黑月游乐城":49,"海角城|贡露城":64,"海角城|维蒂林场":57,"海角城|武林源":80,"云岫桥基地|汇流塔":59,"云岫桥基地|远星大桥":56,"云岫桥基地|岚心城":35,"云岫桥基地|栖羽站":29,"云岫桥基地|塔图站":43,"云岫桥基地|黑月游乐城":42,"云岫桥基地|贡露城":41,"云岫桥基地|维蒂林场":35,"云岫桥基地|武林源":74,"汇流塔|远星大桥":29,"汇流塔|岚心城":79,"汇流塔|栖羽站":73,"汇流塔|塔图站":69,"汇流塔|黑月游乐城":52,"汇流塔|贡露城":68,"汇流塔|维蒂林场":61,"汇流塔|武林源":84,"远星大桥|岚心城":76,"远星大桥|栖羽站":70,"远星大桥|塔图站":66,"远星大桥|黑月游乐城":49,"远星大桥|贡露城":65,"远星大桥|维蒂林场":58,"远星大桥|武林源":81,"岚心城|栖羽站":24,"岚心城|塔图站":64,"岚心城|黑月游乐城":63,"岚心城|贡露城":62,"岚心城|维蒂林场":56,"岚心城|武林源":95,"栖羽站|塔图站":58,"栖羽站|黑月游乐城":57,"栖羽站|贡露城":56,"栖羽站|维蒂林场":50,"栖羽站|武林源":89,"塔图站|黑月游乐城":53,"塔图站|贡露城":39,"塔图站|维蒂林场":32,"塔图站|武林源":84,"黑月游乐城|贡露城":51,"黑月游乐城|维蒂林场":45,"黑月游乐城|武林源":46,"贡露城|维蒂林场":24,"贡露城|武林源":83,"维蒂林场|武林源":76},"levels":[{"level":1,"generalTax":0.1,"specialTax":{"七号自由港":0.07,"阿妮塔能源研究所":0.07},"extraBuy":0.1},{"level":2,"generalTax":0.095,"specialTax":{"七号自由港":0.065,"阿妮塔能源研究所":0.065},"extraBuy":0.2},{"level":3,"generalTax":0.095,"specialTax":{"七号自由港":0.065,"阿妮塔能源研究所":0.065},"extraBuy":0.3},{"level":4,"generalTax":0.09,"specialTax":{"七号自由港":0.06,"阿妮塔能源研究所":0.06},"extraBuy":0.4},{"level":5,"generalTax":0.09,"specialTax":{"七号自由港":0.06,"阿妮塔能源研究所":0.06},"extraBuy":0.5},{"level":6,"generalTax":0.085,"specialTax":{"七号自由港":0.055,"阿妮塔能源研究所":0.055},"extraBuy":0.6},{"level":7,"generalTax":0.085,"specialTax":{"七号自由港":0.055,"阿妮塔能源研究所":0.055},"extraBuy":0.7},{"level":8,"generalTax":0.08,"specialTax":{"七号自由港":0.05,"阿妮塔能源研究所":0.05},"extraBuy":0.8},{"level":9,"generalTax":0.08,"specialTax":{"七号自由港":0.05,"阿妮塔能源研究所":0.05},"extraBuy":0.9},{"level":10,"generalTax":0.075,"specialTax":{"七号自由港":0.045,"阿妮塔能源研究所":0.045},"extraBuy":1},{"level":11,"generalTax":0.075,"specialTax":{"七号自由港":0.045,"阿妮塔能源研究所":0.045},"extraBuy":1.1},{"level":12,"generalTax":0.07,"specialTax":{"七号自由港":0.04,"阿妮塔能源研究所":0.04},"extraBuy":1.2},{"level":13,"generalTax":0.07,"specialTax":{"七号自由港":0.04,"阿妮塔能源研究所":0.04},"extraBuy":1.3},{"level":14,"generalTax":0.065,"specialTax":{"七号自由港":0.035,"阿妮塔能源研究所":0.035},"extraBuy":1.4},{"level":15,"generalTax":0.065,"specialTax":{"七号自由港":0.035,"阿妮塔能源研究所":0.035},"extraBuy":1.5},{"level":16,"generalTax":0.06,"specialTax":{"七号自由港":0.03,"阿妮塔能源研究所":0.03},"extraBuy":1.6},{"level":17,"generalTax":0.06,"specialTax":{"七号自由港":0.03,"阿妮塔能源研究所":0.03},"extraBuy":1.7},{"level":18,"generalTax":0.055,"specialTax":{"七号自由港":0.025,"阿妮塔能源研究所":0.025},"extraBuy":1.8},{"level":19,"generalTax":0.055,"specialTax":{"七号自由港":0.025,"阿妮塔能源研究所":0.025},"extraBuy":1.9},{"level":20,"generalTax":0.05,"specialTax":{"七号自由港":0.02,"阿妮塔能源研究所":0.02},"extraBuy":2}],"attach":{"荒原站":"修格里城","淘金乐园":"曼德矿场","维蒂林场":"贡露城","黑月游乐城":"雪金城","阿妮塔战备工厂":"澄明数据中心","阿妮塔能源研究所":"七号自由港","云岫桥基地":"铁山城","栖羽站":"岚心城","远星大桥":"贡露城","汇流塔":"海角城","铁盟哨站":"修格里城"},"prestigeCities":["修格里城","七号自由港","澄明数据中心","曼德矿场","阿妮塔发射中心","海角城","岚心城","塔图站","贡露城","武林源","雪金城","铁山城"]}

    // ---------------------------------------------------------------- 常量
    const TAB_ID = 'dsh-columba-route'
    const TAB_KIND = 'columba-route'
    const PANEL_ID = 'columba-route' // 左侧导航「跑商」与 main 面板共用的 id
    const GOLD_ID = 84 // 纯金线材：PRODUCTS 数组 1-based 第 84 号
    const EXCLUDED = ['武林源'] // 活动地图，暂时没有复刻
    const SETTINGS_KEY = 'dsh.columba-route.settings.v1'
    const API_BASES = ['/api/columba-route', '/columba-route/api']
    const POLL_MS = 180000

    const DEFAULTS = {
      threshold: 10000,
      booksGo: 5,
      booksBack: 5,
      maxLot: 1043,
      prestige: 20,
      showGold: 3,
      showRoutes: 3,
    }

    const CITY_INDEX = Object.create(null)
    DATA.cities.forEach((name, i) => { CITY_INDEX[name] = i + 1 })
    const PRESTIGE_SET = new Set(DATA.prestigeCities)
    const ATTACH = DATA.attach || {}
    const LEVELS = DATA.levels
    const FATIGUE = DATA.fatigue
    const PRODUCTS = DATA.products

    // ---------------------------------------------------------------- 算法
    const jsRound = (x) => Math.floor(x + 0.5)

    /** 城市 → 声望主城 → 等级；找不到等级就跳过该城（与站点一致）。 */
    function prestigeLevel(city, cfg) {
      const main = ATTACH[city] || city
      if (!PRESTIGE_SET.has(main)) return null
      const level = Number(cfg.prestige)
      return Number.isFinite(level) ? Math.max(1, Math.min(20, Math.trunc(level))) : null
    }

    /** 该城税率：卫星城沿用主城的特殊税率（七号自由港 / 能源研究所更低）。 */
    function taxRate(city, level) {
      const main = ATTACH[city] || city
      const row = LEVELS[level - 1]
      const special = row.specialTax || {}
      return typeof special[main] === 'number' ? special[main] : row.generalTax
    }

    function fatigueOf(a, b) {
      return FATIGUE[a + '|' + b] ?? FATIGUE[b + '|' + a] ?? 0
    }

    function priceOf(prices, productId, kind, city) {
      const product = prices[String(productId)]
      if (!product) return 0
      const byCity = product[kind]
      if (!byCity) return 0
      const quote = byCity[String(CITY_INDEX[city])]
      if (!quote) return 0
      return Number(quote.p) || 0
    }

    /**
     * 单程：origin 买、dest 卖，用 books 本进货书。
     * 与 columba_monitor/monitor.py 的 leg_profit 同口径：
     * 买价用实时 b 价、卖价用实时 s 价、两道税、单件利润保留小数、整腿最后取整。
     */
    function legProfit(origin, dest, books, prices, cfg) {
      const empty = { profit: 0, picks: [], used: 0, fatigue: 0, books }
      const level = prestigeLevel(origin, cfg)
      const destLevel = prestigeLevel(dest, cfg)
      if (level === null || destLevel === null) return empty

      const row = LEVELS[level - 1]
      const extraBuy = Number(row.extraBuy) || 0
      const originTax = taxRate(origin, level)
      const destTax = taxRate(dest, destLevel)
      const maxLot = Math.max(1, Math.trunc(Number(cfg.maxLot) || 1043))
      const bargain = 0
      const raisePct = 0

      const candidates = []
      for (const product of PRODUCTS) {
        const baseLot = (product.bl || {})[origin]
        if (!baseLot) continue
        const marketSell = priceOf(prices, product.i, 's', dest)
        const marketBuy = priceOf(prices, product.i, 'b', origin)
        if (!(marketSell > 0) || !(marketBuy > 0)) continue

        const buyPrice = marketBuy * (1 - bargain / 100)
        const sellPrice = jsRound(marketSell * (1 + raisePct / 100))
        let unit = sellPrice - buyPrice
        unit -= unit * destTax
        unit -= buyPrice * originTax
        if (!(unit > 0)) continue

        const buyLot = jsRound(Number(baseLot) * (100 + 100 * extraBuy) / 100)
        if (!(buyLot > 0)) continue

        candidates.push({ name: product.n, unit, buyPrice, sellPrice, buyLot, available: buyLot * (books + 1) })
      }

      candidates.sort((a, b) => b.unit - a.unit)

      let remaining = maxLot
      let raw = 0
      const picks = []
      for (const item of candidates) {
        if (remaining <= 0) break
        const qty = Math.min(remaining, item.available)
        if (qty <= 0) continue
        picks.push({
          name: item.name,
          qty,
          unit: item.unit,
          profit: jsRound(item.unit * qty),
          buyPrice: jsRound(item.buyPrice),
          sellPrice: item.sellPrice,
        })
        remaining -= qty
        raw += item.unit * qty
      }

      return {
        profit: jsRound(raw),
        picks,
        used: maxLot - remaining,
        fatigue: fatigueOf(origin, dest),
        books,
      }
    }

    const activeCities = () => DATA.cities.filter((c) => !EXCLUDED.includes(c))

    /** 所有无序城市对的往返收益；固定「去程 / 回程」本数，双向都试，取更赚的方向当去程。 */
    function computeRoutes(prices, cfg) {
      const booksGo = Math.max(0, Math.min(50, Math.trunc(Number(cfg.booksGo) || 0)))
      const booksBack = Math.max(0, Math.min(50, Math.trunc(Number(cfg.booksBack) || 0)))
      const cities = activeCities()
      const cache = new Map()

      const leg = (a, b, n) => {
        const key = a + '|' + b + '|' + n
        let value = cache.get(key)
        if (!value) {
          value = legProfit(a, b, n, prices, cfg)
          cache.set(key, value)
        }
        return value
      }

      const routes = []
      for (let i = 0; i < cities.length; i += 1) {
        for (let j = i + 1; j < cities.length; j += 1) {
          const a = cities[i]
          const b = cities[j]
          let best = null
          for (const [x, y] of [[a, b], [b, a]]) {
            const go = leg(x, y, booksGo)
            const back = leg(y, x, booksBack)
            const total = go.profit + back.profit
            if (!best || total > best.total) {
              best = { from: x, to: y, total, go, back, fatigue: go.fatigue + back.fatigue }
            }
          }
          if (best && best.total > 0) routes.push(best)
        }
      }

      routes.sort((a, b) => (b.total - a.total) || (a.fatigue - b.fatigue))
      return routes
    }

    /** 金线各城现价，按价格降序。 */
    function goldQuotes(prices) {
      const rows = []
      for (const city of DATA.cities) {
        if (EXCLUDED.includes(city)) continue
        const quote = prices[String(GOLD_ID)] && prices[String(GOLD_ID)].s
          ? prices[String(GOLD_ID)].s[String(CITY_INDEX[city])]
          : null
        if (!quote || !(Number(quote.p) > 0)) continue
        rows.push({ city, price: Number(quote.p), trend: Number(quote.v) || 0 })
      }
      rows.sort((a, b) => b.price - a.price)
      return rows
    }

    // ---------------------------------------------------------------- 数据
    let resolvedBase = null
    async function resolveBase() {
      if (resolvedBase) return resolvedBase
      for (const base of API_BASES) {
        try {
          const res = await fetch(base + '/ping', {
            credentials: 'same-origin',
            signal: AbortSignal.timeout ? AbortSignal.timeout(3000) : undefined,
          })
          if (res.ok) {
            resolvedBase = base
            return base
          }
        } catch (error) {
          // 换下一条通道（桌面走 connection.fetch，Web 走 webServer 前缀）
        }
      }
      resolvedBase = API_BASES[0]
      return resolvedBase
    }

    async function requestPrices() {
      const base = await resolveBase()
      const res = await fetch(base + '/prices?ts=' + Date.now(), {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined,
      })
      const body = await res.json().catch(() => null)
      if (!res.ok || !body || !body.ok) {
        throw new Error((body && body.error) || ('HTTP ' + res.status))
      }
      return { data: body.data, fetchedAt: body.fetchedAt }
    }

    function loadSettings() {
      try {
        const raw = window.localStorage.getItem(SETTINGS_KEY)
        if (!raw) return { ...DEFAULTS }
        const parsed = JSON.parse(raw)
        const merged = { ...DEFAULTS }
        for (const key of Object.keys(DEFAULTS)) {
          const value = Number(parsed[key])
          if (Number.isFinite(value)) merged[key] = value
        }
        return merged
      } catch (error) {
        return { ...DEFAULTS }
      }
    }

    function saveSettings(settings) {
      try {
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
      } catch (error) {
        // 隐私模式写不进去也不该炸面板
      }
    }

    // ---------------------------------------------------------------- 展示工具
    const fmt = (n) => Math.round(n).toLocaleString('en-US')
    const ink = 'var(--dsw-alias-label-primary, #1f2328)'
    const inkSoft = 'var(--dsw-alias-label-secondary, #5f6672)'
    const inkFaint = 'var(--dsw-alias-label-tertiary, #8a919c)'
    const line = 'var(--dsw-alias-border-l2, rgba(0,0,0,0.10))'
    const layer = 'var(--dsw-alias-bg-layer-1, rgba(255,255,255,0.62))'
    const hover = 'var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,0.04))'
    const accent = 'var(--dsw-alias-brand-primary, #4d6bfe)'
    const danger = 'var(--dsw-alias-state-error-primary, #d1242f)'
    const good = 'var(--dsw-alias-state-success-primary, #1a7f37)'

    const sectionTitle = (text, aside) => h('div', {
      style: {
        display: 'flex', alignItems: 'baseline', justifyContent: 'space-between',
        gap: 8, margin: '14px 0 8px',
      },
    }, [
      h('div', { key: 't', style: { fontSize: 12, fontWeight: 600, letterSpacing: 0.4, color: inkSoft } }, text),
      aside ? h('div', { key: 'a', style: { fontSize: 11, color: inkFaint } }, aside) : null,
    ])

    const chipStyle = (active) => ({
      fontSize: 11,
      lineHeight: '18px',
      padding: '2px 8px',
      borderRadius: 999,
      border: '0.5px solid ' + (active ? 'transparent' : line),
      background: active ? accent : 'transparent',
      color: active ? '#fff' : inkSoft,
      cursor: 'pointer',
    })

    function NumberField({ label, value, min, max, step, onChange }) {
      return h('label', {
        style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
      }, [
        h('span', { key: 'l', style: { fontSize: 12, color: inkSoft } }, label),
        h('input', {
          key: 'i',
          type: 'number',
          value,
          min,
          max,
          step: step || 1,
          onChange: (event) => {
            const next = Number(event.target.value)
            if (Number.isFinite(next)) onChange(next)
          },
          style: {
            width: 92,
            fontSize: 12,
            padding: '3px 6px',
            borderRadius: 6,
            border: '0.5px solid ' + line,
            background: 'transparent',
            color: ink,
            textAlign: 'right',
            outline: 'none',
          },
        }),
      ])
    }

    function GoldTable({ rows, threshold, limit }) {
      const shown = rows.slice(0, Math.max(1, limit))
      return h('div', { style: { border: '0.5px solid ' + line, borderRadius: 10, overflow: 'hidden' } },
        shown.map((row, index) => {
          const hot = row.price > threshold
          const delta = row.trend - 100
          return h('div', {
            key: row.city,
            style: {
              display: 'grid',
              gridTemplateColumns: '18px 1fr auto',
              alignItems: 'center',
              gap: 8,
              padding: '7px 10px',
              borderTop: index === 0 ? 'none' : '0.5px solid ' + line,
              background: hot ? 'rgba(209,36,47,0.07)' : 'transparent',
            },
          }, [
            h('div', { key: 'n', style: { fontSize: 11, color: inkFaint } }, String(index + 1)),
            h('div', { key: 'c', style: { minWidth: 0 } }, [
              h('div', { key: 'name', style: { fontSize: 12.5, color: ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, row.city),
              h('div', { key: 'gap', style: { fontSize: 10.5, color: hot ? danger : inkFaint, marginTop: 1 } },
                hot ? ('超出阈值 ' + fmt(row.price - threshold)) : ('距阈值 ' + fmt(threshold - row.price))),
            ]),
            h('div', { key: 'p', style: { textAlign: 'right' } }, [
              h('div', { key: 'v', style: { fontSize: 13.5, fontWeight: 600, color: hot ? danger : ink, fontVariantNumeric: 'tabular-nums' } }, fmt(row.price)),
              h('div', { key: 'd', style: { fontSize: 10.5, color: delta >= 0 ? good : inkFaint } }, (delta >= 0 ? '↑' : '↓') + Math.abs(delta) + '%'),
            ]),
          ])
        }),
      )
    }

    function LegBlock({ title, leg }) {
      const picks = leg.picks.slice(0, 3)
      return h('div', { style: { marginTop: 8 } }, [
        h('div', { key: 'h', style: { display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: inkSoft } }, [
          h('span', { key: 't' }, title + ' · ' + leg.books + ' 本'),
          h('span', { key: 'p', style: { color: ink, fontVariantNumeric: 'tabular-nums' } }, fmt(leg.profit)),
        ]),
        picks.length === 0
          ? h('div', { key: 'e', style: { fontSize: 11, color: inkFaint, marginTop: 4 } }, '这一程没有正利润商品')
          : h('div', { key: 'l', style: { marginTop: 4 } }, picks.map((pick) => h('div', {
            key: pick.name,
            style: { display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11.5, color: inkSoft, padding: '1px 0' },
          }, [
            h('span', { key: 'n', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, pick.name + ' ×' + pick.qty),
            h('span', { key: 'v', style: { color: ink, fontVariantNumeric: 'tabular-nums' } }, fmt(pick.profit)),
          ]))),
      ])
    }

    function RouteCard({ route, index, open, onToggle }) {
      const ratio = route.fatigue > 0 ? route.total / route.fatigue : null
      return h('div', {
        style: { border: '0.5px solid ' + line, borderRadius: 10, overflow: 'hidden', marginBottom: 8, background: layer },
      }, [
        h('button', {
          key: 'head',
          type: 'button',
          onClick: onToggle,
          style: {
            width: '100%', textAlign: 'left', cursor: 'pointer', border: 'none',
            background: 'transparent', color: ink, padding: '9px 10px', display: 'block',
          },
        }, [
          h('div', { key: 'row1', style: { display: 'flex', alignItems: 'baseline', gap: 8 } }, [
            h('span', { key: 'n', style: { fontSize: 11, color: inkFaint, width: 14 } }, String(index + 1)),
            h('span', { key: 'c', style: { flex: 1, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
              route.from + ' → ' + route.to),
            h('span', { key: 'p', style: { fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums' } }, fmt(route.total)),
          ]),
          h('div', { key: 'row2', style: { display: 'flex', gap: 10, marginTop: 3, fontSize: 10.5, color: inkFaint, paddingLeft: 22 } }, [
            h('span', { key: 'b' }, '去 ' + route.go.books + ' / 回 ' + route.back.books + ' 本'),
            h('span', { key: 'f' }, '体力 ' + route.fatigue),
            ratio === null ? null : h('span', { key: 'r' }, '比 ' + fmt(ratio)),
            h('span', { key: 'x', style: { marginLeft: 'auto' } }, open ? '收起' : '展开'),
          ]),
        ]),
        open ? h('div', {
          key: 'body',
          style: { padding: '0 10px 10px', borderTop: '0.5px solid ' + line },
        }, [
          h(LegBlock, { key: 'go', title: '去程 ' + route.from + ' → ' + route.to, leg: route.go }),
          h(LegBlock, { key: 'back', title: '回程 ' + route.to + ' → ' + route.from, leg: route.back }),
        ]) : null,
      ])
    }

    // ---------------------------------------------------------------- 面板
    function Panel() {
      const [settings, setSettings] = useState(loadSettings)
      const [payload, setPayload] = useState(null)
      const [loading, setLoading] = useState(false)
      const [error, setError] = useState('')
      const [openIndex, setOpenIndex] = useState(-1)
      const [showSettings, setShowSettings] = useState(false)

      const mounted = useRef(true)

      const refresh = useCallback(async () => {
        setLoading(true)
        try {
          const next = await requestPrices()
          if (!mounted.current) return
          setPayload(next)
          setError('')
        } catch (error) {
          if (mounted.current) setError(String((error && error.message) || error))
        } finally {
          if (mounted.current) setLoading(false)
        }
      }, [])

      useEffect(() => {
        mounted.current = true
        refresh()
        const timer = window.setInterval(refresh, POLL_MS)
        return () => {
          mounted.current = false
          window.clearInterval(timer)
        }
      }, [refresh])

      useEffect(() => { saveSettings(settings) }, [settings])

      const prices = payload ? payload.data : null
      const gold = useMemo(() => (prices ? goldQuotes(prices) : []), [prices])
      const routes = useMemo(() => (prices ? computeRoutes(prices, settings) : []), [prices, settings])

      const hot = gold.filter((row) => row.price > settings.threshold)
      const dataTime = payload && payload.fetchedAt
        ? new Date(payload.fetchedAt).toLocaleTimeString('zh-CN', { hour12: false })
        : '—'

      const set = (key) => (value) => setSettings((prev) => ({ ...prev, [key]: value }))

      if (!prices) {
        return h('div', { style: { padding: 16, color: inkSoft, fontSize: 12.5 } }, [
          h('div', { key: 'title', style: { fontSize: 14, fontWeight: 600, color: ink, marginBottom: 10 } }, '科伦巴跑商'),
          error
            ? h('div', { key: 'err' }, [
              h('div', { key: 'm', style: { color: danger, marginBottom: 8 } }, '取价失败：' + error),
              h('button', { key: 'r', type: 'button', onClick: refresh, style: chipStyle(true) }, '重试'),
            ])
            : h('div', { key: 'load' }, loading ? '正在获取行情…' : '等待行情…'),
        ])
      }

      return h('div', {
        style: {
          padding: '12px 12px 20px',
          fontSize: 12.5,
          color: ink,
          overflowY: 'auto',
          height: '100%',
          boxSizing: 'border-box',
        },
      }, [
        // 头部
        h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', gap: 8 } }, [
          h('div', { key: 't', style: { fontSize: 15, fontWeight: 600, flex: 1 } }, '科伦巴跑商'),
          h('div', { key: 'time', style: { fontSize: 10.5, color: inkFaint } }, dataTime),
          h('button', {
            key: 'refresh',
            type: 'button',
            title: '立即刷新',
            onClick: refresh,
            disabled: loading,
            style: {
              border: '0.5px solid ' + line, background: 'transparent', color: loading ? inkFaint : inkSoft,
              borderRadius: 6, fontSize: 11.5, padding: '3px 8px', cursor: loading ? 'default' : 'pointer',
            },
          }, loading ? '刷新中' : '刷新'),
          h('button', {
            key: 'gear',
            type: 'button',
            title: '参数设置',
            onClick: () => setShowSettings((v) => !v),
            style: {
              border: '0.5px solid ' + line, background: showSettings ? accent : 'transparent',
              color: showSettings ? '#fff' : inkSoft, borderRadius: 6, fontSize: 11.5,
              padding: '3px 8px', cursor: 'pointer',
            },
          }, '设置'),
        ]),

        hot.length > 0
          ? h('div', {
            key: 'alert',
            style: {
              marginTop: 10, padding: '7px 10px', borderRadius: 8, fontSize: 12,
              background: 'rgba(209,36,47,0.10)', color: danger, border: '0.5px solid rgba(209,36,47,0.35)',
            },
          }, '⚠ 金线破万：' + hot.map((row) => row.city + ' ' + fmt(row.price)).join('、'))
          : null,

        showSettings ? h('div', {
          key: 'settings',
          style: {
            marginTop: 10, padding: '10px 12px', border: '0.5px solid ' + line,
            borderRadius: 10, background: layer,
          },
        }, [
          h(NumberField, { key: 'th', label: '提醒阈值', value: settings.threshold, min: 1, step: 100, onChange: set('threshold') }),
          h(NumberField, { key: 'go', label: '去程进货书', value: settings.booksGo, min: 0, max: 50, onChange: set('booksGo') }),
          h(NumberField, { key: 'back', label: '回程进货书', value: settings.booksBack, min: 0, max: 50, onChange: set('booksBack') }),
          h(NumberField, { key: 'lot', label: '货舱容量', value: settings.maxLot, min: 1, step: 1, onChange: set('maxLot') }),
          h(NumberField, { key: 'pre', label: '贸易等级 / 声望', value: settings.prestige, min: 1, max: 20, onChange: set('prestige') }),
          h('div', { key: 'note', style: { fontSize: 10.5, color: inkFaint, marginTop: 4 } }, '已排除活动地图：' + EXCLUDED.join('、')),
        ]) : null,

        sectionTitle('金线行情', '阈值 ' + fmt(settings.threshold)),
        h(GoldTable, { key: 'gold', rows: gold, threshold: settings.threshold, limit: settings.showGold }),

        sectionTitle('往返利润 Top ' + settings.showRoutes, '去 ' + settings.booksGo + ' / 回 ' + settings.booksBack + ' 本 · 货舱 ' + settings.maxLot),
        routes.slice(0, settings.showRoutes).map((route, index) => h(RouteCard, {
          key: route.from + '|' + route.to,
          route,
          index,
          open: openIndex === index,
          onToggle: () => setOpenIndex((value) => (value === index ? -1 : index)),
        })),

        error
          ? h('div', { key: 'err', style: { marginTop: 10, fontSize: 11, color: danger } }, '上一次刷新失败：' + error)
          : null,

        h('div', { key: 'foot', style: { marginTop: 14, fontSize: 10.5, color: inkFaint, lineHeight: 1.6 } },
          '数据来自科伦巴商会价格接口，每 3 分钟自动刷新。算法与本地 monitor.py 同口径；仅供跑商参考。'),
      ])
    }

    // 左侧导航图标（props: size / active）
    function PanelIcon({ size = 18, active = false }) {
      const stroke = active ? accent : 'currentColor'
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke,
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      }, [
        h('path', { key: 'line', d: 'M3.5 17.5 8.8 11.6l3.7 3.4L20.5 5.6' }),
        h('path', { key: 'dot', d: 'M16.4 5.6h4.1v4.1' }),
        h('circle', { key: 'coin', cx: 6.4, cy: 18.2, r: 2.1 }),
      ])
    }

    // 左侧「跑商」主面板：比右侧栏宽，居中限宽更好读
    function MainView() {
      return h('div', {
        style: {
          height: '100%',
          overflowY: 'auto',
          background: 'var(--dsw-alias-bg-base, transparent)',
        },
      }, [
        h('div', {
          key: 'wrap',
          style: { maxWidth: 760, margin: '0 auto', padding: '18px 20px 32px' },
        }, h(Panel)),
      ])
    }

    // ---------------------------------------------------------------- 自检探针
    // 客户端有没有被加载、apply 有没有跑，从浏览器控制台看不到时用这个上报：
    // 宿主半端的 /report 记住最后一次上报，终端 GET 一下就知道。
    function report(stage, error) {
      try {
        const query = new URLSearchParams({
          stage: String(stage),
          ok: error ? '0' : '1',
          msg: error ? String((error && (error.stack || error.message)) || error).slice(0, 600) : '',
          t: String(Date.now()),
        })
        fetch('/api/columba-route/report?' + query.toString(), { credentials: 'same-origin' }).catch(() => {})
      } catch {
        /* 探针失败不影响面板 */
      }
    }

    // ---------------------------------------------------------------- 注册
    function apply(ctx) {
      report('apply')
      const tabs = ctx.get('sidebarRightTabs')
      const slots = ctx.get('slots')

      // 左侧导航「跑商」：main 面板 + sidebar.panellist 图标（与 插件/自动化任务 同级）
      if (slots && typeof slots.inject === 'function') {
        try {
          ctx.effect(() => slots.inject('main', () => slots.register({
            name: 'main',
            key: PANEL_ID,
          }, () => h(MainView))), 'columba-route: main panel')
          report('main-ok')
        } catch (error) {
          report('main-fail', error)
        }
        try {
          ctx.effect(() => slots.inject('sidebar.panellist', () => slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 12,
            label: '跑商',
          }, PanelIcon)), 'columba-route: sidebar entry')
          report('nav-ok')
        } catch (error) {
          report('nav-fail', error)
        }
      }

      if (tabs && typeof tabs.register === 'function') {
        ctx.effect(() => tabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          priority: 'extension',
          title: () => '跑商',
          keepMounted: true,
          guide: [{
            id: TAB_ID,
            title: () => '科伦巴跑商',
            description: () => '金线行情与往返利润前三',
            order: 60,
          }],
        }), 'columba-route: tab type')
      }

      if (slots && typeof slots.inject === 'function') {
        ctx.effect(() => slots.inject('sidebar.right.pane.tab', () => slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
          order: 5,
        }, () => h(Panel))), 'columba-route: pane body')
      }
    }

    return {
      inject: ['slots', 'sidebarRightTabs'],
      apply,
      __test: { legProfit, computeRoutes, goldQuotes, DEFAULTS, DATA, Panel, GoldTable, RouteCard },
    }
  },
})
