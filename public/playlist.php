<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
$found = false;
foreach (array('assets','Assets','ASSETS','asstets','assets/assets','assets/music','assets/audio') as $folder) {
    $dir = __DIR__ . '/' . $folder;
    if (!is_dir($dir) || is_link($dir) || !is_readable($dir)) continue;
    $found = true;
    $files = array();
    $entries = @scandir($dir);
    if (!$entries) continue;
    foreach ($entries as $name) {
        if ($name[0] === '.' || !preg_match('/\.(mp3|m4a|ogg|wav|aac|flac|opus|webm|mp4)$/iD', $name)) continue;
        $path = $dir . '/' . $name;
        if (!is_link($path) && is_file($path) && is_readable($path) && preg_match('//u', $name)) $files[] = $name;
    }
    if (count($files)) {
        natcasesort($files);
        echo json_encode(array('folder'=>$folder,'files'=>array_values($files)), JSON_UNESCAPED_UNICODE);
        exit;
    }
}
echo json_encode(array('error'=>$found?'No supported audio files in assets/':'Missing or unreadable assets/'));
