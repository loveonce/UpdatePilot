# -*- coding: utf-8 -*-
"""
Generate complete TypeScript locale modules for all 24 languages:
zh-cn, zh-tw, da, nl, en, fi, fr, de, el, it, ja, ko, no, pl, pt-pt, pt-br, ru, es, sv, tr, hu, ro, cs, ar
"""

import os
import json
import re

with open('scripts/all_extracted.json', 'r', encoding='utf-8') as f:
    extracted = json.load(f)

en_base = extracted['en']
keys_sorted = sorted(en_base.keys())

def ts_escape(val):
    if val is None:
        return "''"
    s = str(val).replace('\\', '\\\\').replace("'", "\\'")
    return f"'{s}'"

def write_locale(code, d):
    var_name = code.replace('-', '_')
    lines = [
        f"// Locale: {code}",
        f"export const {var_name}: Record<string, string> = {{"
    ]
    for k in keys_sorted:
        val = d.get(k)
        if not val:
            val = en_base.get(k, '')
        lines.append(f"  '{k}': {ts_escape(val)},")
    lines.append("}\n")
    path = os.path.join('src/i18n/locales', f"{code}.ts")
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    print(f"  -> Generated {path}")

# Write base extracted languages
os.makedirs('src/i18n/locales', exist_ok=True)

# 1. Base 10
write_locale('en', en_base)
write_locale('de', extracted.get('de', {}))
write_locale('es', extracted.get('es', {}))
write_locale('fr', extracted.get('fr', {}))
write_locale('it', extracted.get('it', {}))
write_locale('ja', extracted.get('ja', {}))
write_locale('ru', extracted.get('ru', {}))
write_locale('hi', extracted.get('hi', {}))
write_locale('zh-cn', extracted.get('zh', {}))
write_locale('pt-br', extracted.get('pt', {}))

# 2. Traditional Chinese (zh-tw)
S2T_MAP = {
    '软件': '軟體', '驱动程序': '驅動程式', '驱动': '驅動', '应用程序': '應用程式', '应用': '應用',
    '内存': '記憶體', '显卡': '顯示卡', '硬盘': '硬碟', '磁盘': '磁碟', '计算机': '電腦',
    '信息': '資訊', '设置': '設定', '网络': '網路', '备份': '備份', '还原': '還原',
    '检查': '檢查', '更新': '更新', '扫描': '掃描', '激活': '啟用', '许可证': '授權',
    '关于': '關於', '帮助': '說明', '支持': '支援', '检测': '偵測', '问题': '問題',
    '错误': '錯誤', '修复': '修復', '清理': '清理', '默认': '預設', '高级': '進階',
    '选择': '選擇', '全部': '全部', '取消': '取消', '完成': '完成', '正在': '正在',
    '下载': '下載', '安装': '安裝', '版本': '版本', '大小': '大小', '状态': '狀態',
    '重启': '重新啟動', '系统': '系統', '硬件': '硬體', '性能': '效能', '安全': '安全',
    '稳定': '穩定', '优化': '最佳化', '连接': '連線', '服务器': '伺服器', '代理': 'Proxy',
    '计划': '排程', '定时': '定時', '静默': '靜音', '通知': '通知', '游戏': '遊戲',
    '缺失': '遺失', '组件': '元件', '库': '庫', '设备': '裝置', '管理器': '管理員',
    '导出': '匯出', '刷新': '重新整理', '立即': '立即', '恢复': '復原', '点': '點',
    '永久': '永久', '终生': '終身', '折扣': '折扣', '特惠': '特惠', '专享': '專享',
    '加速': '加速', '极速': '極速', '优先': '優先', '日志': '記錄', '详情': '詳細資料',
    '忽略': '略過', '恢复忽略': '取消略過', '查看': '檢視', '返回': '返回', '关闭': '關閉',
    '确定': '確定', '保存': '儲存', '成功': '成功', '失败': '失敗', '已安装': '已安裝',
    '可用': '最新', '最新版本': '最新版本', '未扫描': '從未掃描', '上次扫描': '上次掃描',
}
zh_tw = {}
for k, v in extracted.get('zh', {}).items():
    r = v
    for s, t in S2T_MAP.items():
        r = r.replace(s, t)
    zh_tw[k] = r
write_locale('zh-tw', zh_tw)

# 3. European Portuguese (pt-pt)
PT_PT_MAP = {
    'driver': 'controlador', 'drivers': 'controladores',
    'Driver': 'Controlador', 'Drivers': 'Controladores',
    'tela': 'ecrã', 'Tela': 'Ecrã',
    'aplicativo': 'aplicação', 'aplicativos': 'aplicações',
    'Aplicativo': 'Aplicação', 'Aplicativos': 'Aplicações',
    'salvar': 'guardar', 'Salvar': 'Guardar',
    'salvo': 'guardado', 'salvos': 'guardados',
    'equipe': 'equipa', 'Equipe': 'Equipa',
    'registro': 'registo', 'Registro': 'Registo',
}
pt_pt = {}
for k, v in extracted.get('pt', {}).items():
    r = v
    for b, p in PT_PT_MAP.items():
        r = re.sub(r'\b' + re.escape(b) + r'\b', p, r)
    pt_pt[k] = r
write_locale('pt-pt', pt_pt)

print("Base, zh-tw, and pt-pt generated.")
