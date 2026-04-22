package com.shadowlink.gateway.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.core.io.buffer.DataBufferUtils;
import org.springframework.core.io.buffer.DefaultDataBufferFactory;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.client.WebClient;

@Slf4j
@Tag(name = "RAG Proxy", description = "Proxy RAG and file requests to Python AI service")
@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class RagProxyController {

    @Qualifier("aiWebClient")
    private final WebClient webClient;

    @Operation(summary = "List RAG indices (proxy to Python)")
    @GetMapping(value = "/rag/indices", produces = MediaType.APPLICATION_JSON_VALUE)
    public String listIndices() {
        return webClient.get()
                .uri("/v1/rag/indices")
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .bodyToMono(String.class)
                .block();
    }

    @Operation(summary = "Delete RAG index by mode (proxy to Python)")
    @DeleteMapping(value = "/rag/indices/{modeId}", produces = MediaType.APPLICATION_JSON_VALUE)
    public String deleteIndex(@PathVariable String modeId) {
        return webClient.delete()
                .uri("/v1/rag/indices/{modeId}", modeId)
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .bodyToMono(String.class)
                .block();
    }

    @Operation(summary = "List supported file formats (proxy to Python)")
    @GetMapping(value = "/file/formats", produces = MediaType.APPLICATION_JSON_VALUE)
    public String listFormats() {
        return webClient.get()
                .uri("/v1/file/formats")
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .bodyToMono(String.class)
                .block();
    }

    @Operation(summary = "Upload file and ingest into RAG index (proxy to Python)")
    @PostMapping(value = "/file/upload-and-ingest", produces = MediaType.APPLICATION_JSON_VALUE)
    public String uploadAndIngest(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "mode_id", defaultValue = "general") String modeId) {

        MultipartBodyBuilder builder = new MultipartBodyBuilder();
        builder.part("file", file.getResource())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "form-data; name=file; filename=" + file.getOriginalFilename());

        return webClient.post()
                .uri(uriBuilder -> uriBuilder
                        .path("/v1/file/upload-and-ingest")
                        .queryParam("mode_id", modeId)
                        .build())
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(BodyInserters.fromMultipartData(builder.build()))
                .retrieve()
                .bodyToMono(String.class)
                .block();
    }
}
